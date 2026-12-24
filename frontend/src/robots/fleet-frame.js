import { cellOf, lotOf, nodeId } from "@/lot/layout"

import { EMPTY_FRAME, formatNumber } from "@/simulation/frame"
import { outsideExitPose, queuePose, slotCenter } from "@/simulation/motion"

export const FLEET_TICK_MS = 340
const ALERT_TICKS = 12
const NEUTRAL_ACCENT = "#ffffff"
const QUEUED_LAST = 1000

function placeVehicle(state, vehicle, queueIndex) {
  const lot = lotOf(state.map)
  const { place, angle } = vehicle
  switch (place.kind) {
    case "queue": {
      const gate = lot.gates.find(({ id }) => id === place.gateId)
      return gate
        ? {
            ...queuePose(lot, nodeId(gate.cell), queueIndex),
            phase: "waiting",
          }
        : null
    }
    case "slot":
      return {
        ...slotCenter(lot.findSlot(place.slotId)),
        angle,
        phase: "parked",
      }
    case "lane": {
      const [x, y] = cellOf(place.node)
      return { x, y, angle, phase: "driving" }
    }
    case "gone": {
      const { x, y } = outsideExitPose(
        lot,
        nodeId(lot.findGate(place.gateId).cell)
      )
      return { x, y, angle, phase: "gone" }
    }
    case "left":
      return null
  }
}

function listCars(state) {
  const pickupOrder = (vehicle) => {
    const index = state.tasks.findIndex(
      (task) => task.vehicle?.id === vehicle.id && task.kind === "park"
    )
    const task = state.tasks[index]
    if (task?.status !== "active") return QUEUED_LAST + index
    const robot = state.robots.find(({ taskId }) => taskId === task.id)
    return (robot?.route.length ?? 0) + index / 100
  }
  const queues = new Map()
  const positions = new Map()
  for (const vehicle of [...state.vehicles].sort(
    (a, b) => pickupOrder(a) - pickupOrder(b)
  )) {
    if (vehicle.place.kind !== "queue") continue
    const { gateId } = vehicle.place
    const position = queues.get(gateId) ?? 0
    positions.set(vehicle.id, position)
    queues.set(gateId, position + 1)
  }
  return state.vehicles.flatMap((vehicle) => {
    const pose = placeVehicle(state, vehicle, positions.get(vehicle.id) ?? 0)
    const leader = state.robots.find(
      ({ vehicleId }) => vehicleId === vehicle.id
    )
    return pose
      ? [
          {
            id: vehicle.id,
            robotId: null,
            look: vehicle.look,
            accent: leader?.accent ?? NEUTRAL_ACCENT,
            ...pose,
          },
        ]
      : []
  })
}

export function describeFleet(state) {
  const { tasks, robots, tick, isSettled } = state
  const finished = tasks.filter(
    ({ status }) => status !== "queued" && status !== "active"
  ).length
  const waiting = robots.filter(({ status }) => status === "waiting").length
  if (robots.length === 0) {
    return "Chưa có robot nào. Thêm robot trong Robot Manager để bắt đầu."
  }
  if (tasks.length === 0) return "Chưa có nhiệm vụ nào. Giao việc cho robot."
  if (tick === 0) {
    return `${robots.length} robot sẵn sàng, ${tasks.length} nhiệm vụ đang chờ`
  }
  if (isSettled) {
    return finished === tasks.length
      ? `Đã xử lý xong ${tasks.length} nhiệm vụ sau ${tick} nhịp`
      : `Dừng ở nhịp ${tick}, còn ${tasks.length - finished} nhiệm vụ chưa làm được`
  }
  return `Nhịp ${tick}: xong ${finished}/${tasks.length} nhiệm vụ${waiting > 0 ? `, ${waiting} robot đang chờ` : ""}`
}

export function toFleetFrame(state) {
  const { robots, tasks, totals, tick } = state
  const doneCount = tasks.filter(({ status }) => status === "done").length
  const lastAlert = state.events.findLast(
    ({ tone }) => tone === "warning" || tone === "danger"
  )
  return {
    ...EMPTY_FRAME,
    durationMs: FLEET_TICK_MS,
    narration: describeFleet(state),
    cars: listCars(state),
    robots: robots.map((robot) => {
      const [x, y] = cellOf(robot.node)
      return {
        id: robot.id,
        accent: robot.accent,
        x,
        y,
        angle: robot.angle,
        status: robot.status,
        leadsVehicleId: robot.tail ? robot.vehicleId : null,
      }
    }),
    routes: robots
      .filter(({ route, isDown, isPaused }) => {
        return route.length > 1 && !isDown && !isPaused
      })
      .map(({ id, accent, route }) => ({ id, accent, nodes: route })),
    oldRoutes: robots.flatMap(({ id, accent, oldRoute }) =>
      oldRoute ? [{ id: `${id}-old`, accent, nodes: oldRoute.nodes }] : []
    ),
    conflicts: state.conflicts.filter(
      ({ node }, index) =>
        !state.conflicts.slice(index + 1).some((other) => other.node === node)
    ),
    marks: robots.flatMap(({ accent, taskId }) => {
      const task = tasks.find(({ id }) => id === taskId)
      return task?.kind === "park" && task.slotId && !task.isCancelling
        ? [{ slotId: task.slotId, tone: "goal", accent }]
        : []
    }),
    obstacles: state.obstacles,
    closedGates: state.closedGates,
    occupied: state.occupied,
    stats: [
      {
        label: "Nhiệm vụ xong",
        value: `${doneCount}/${tasks.length}`,
      },
      {
        label: "Xung đột đã xử lý",
        value: formatNumber(totals.conflicts),
        term: "conflict",
      },
      {
        label: "Tổng số bước",
        value: formatNumber(totals.steps),
        term: "length",
      },
      {
        label: "Tổng chi phí",
        value: formatNumber(totals.cost),
        term: "cost",
      },
      {
        label: "Nhịp phải chờ",
        value: formatNumber(totals.waits),
      },
      {
        label: "Lần đổi đường",
        value: formatNumber(totals.replans),
        term: "replan",
      },
      {
        label: "Node đã duyệt",
        value: formatNumber(totals.explored),
        term: "explored",
      },
      {
        label: "Node đã mở rộng",
        value: formatNumber(totals.expanded),
        term: "expanded",
      },
    ],
    events: state.events,
    alert:
      lastAlert && tick - lastAlert.at <= ALERT_TICKS && !state.isSettled
        ? lastAlert
        : null,
  }
}
