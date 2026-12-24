import { buildGraph } from "@/lot/graph"
import { describeIncident } from "@/lot/incident-text"
import { cellOf, isSameCell, lotOf, nodeId } from "@/lot/layout"

import {
  changeRobot,
  changeTask,
  changeVehicle,
  findTask,
  heldNodes,
  isImmobile,
  report,
  withTask,
} from "@/robots/state"
import {
  openGateIds,
  reassignSlot,
  releaseRobot,
  sendOut,
} from "@/robots/tasks"
import { measureCosts } from "@/solver/demo/shortest-path"

const GIVE_UP_TICKS = 10

export const DEFAULT_DURATION = {
  pedestrian: 10,
  "robot-down": 16,
}

function touchWorld(state) {
  return { ...state, worldVersion: state.worldVersion + 1, isSettled: false }
}

export function expire(initial) {
  const { tick } = initial
  let state = initial
  const gone = state.obstacles.filter(
    ({ until }) => until !== null && until <= tick
  )
  if (gone.length > 0) {
    state = touchWorld({
      ...state,
      obstacles: state.obstacles.filter((item) => !gone.includes(item)),
    })
    for (const { cell, kind } of gone) {
      state = report(
        state,
        "info",
        `${describeIncident({ id: "", at: 0, kind, cell })} đã đi khỏi`,
        "Lối đi thông trở lại."
      )
    }
  }
  for (const robot of initial.robots) {
    if (robot.isDown && robot.recoversAt !== null && robot.recoversAt <= tick) {
      state = repairRobot(state, robot.id)
    }
    if (robot.oldRoute && robot.oldRoute.until <= tick) {
      state = changeRobot(state, robot.id, { oldRoute: null })
    }
  }
  return {
    ...state,
    conflicts: state.conflicts.filter(({ until }) => until > tick),
  }
}

export function repairRobot(state, robotId) {
  const next = changeRobot(touchWorld(state), robotId, {
    isDown: false,
    recoversAt: null,
    stuckVersion: null,
  })
  return report(
    next,
    "success",
    `${robotId} hoạt động trở lại`,
    "Robot tiếp tục nhận hoặc làm nốt nhiệm vụ."
  )
}

function placeObstacle(state, incident, cell) {
  const node = nodeId(cell)
  const holder = state.robots.find((robot) => heldNodes(robot).includes(node))
  if (holder) {
    const isTooLate = state.tick - incident.at >= GIVE_UP_TICKS
    return isTooLate
      ? report(
          state,
          "info",
          `Bỏ qua sự cố ở ${describeIncident(incident)}`,
          `${holder.id} đứng ở ô này quá lâu.`
        )
      : { ...state, pending: [incident, ...state.pending] }
  }
  if (state.obstacles.some((item) => isSameCell(item.cell, cell))) return state
  const kind = incident.kind
  const duration = incident.duration ?? DEFAULT_DURATION[incident.kind] ?? null
  const next = touchWorld({
    ...state,
    obstacles: [
      ...state.obstacles,
      { cell, kind, until: duration === null ? null : state.tick + duration },
    ],
  })
  const affected = next.robots.filter(
    ({ route }) => route.length > 1 && route.includes(node)
  )
  return report(
    next,
    affected.length > 0 ? "warning" : "info",
    describeIncident(incident),
    affected.length > 0
      ? `Chặn đường của ${affected.map(({ id }) => id).join(", ")}, đang tính đường khác.`
      : "Chưa robot nào đi qua ô này."
  )
}

export function closeGate(state, gateId) {
  if (state.closedGates.includes(gateId)) return state
  let next = report(
    touchWorld({ ...state, closedGates: [...state.closedGates, gateId] }),
    "warning",
    `Cổng ${gateId} đóng`,
    "Các robot dùng cổng này sẽ được chuyển sang cổng khác."
  )
  const entries = openGateIds(next, "entry")
  for (const task of state.tasks) {
    if (task.status !== "active" || task.gateId !== gateId) continue
    const robot = next.robots.find(({ taskId }) => taskId === task.id)
    if (!robot) continue
    if (robot.stage === "deliver") {
      next = redirectExit(next, robot, gateId)
      continue
    }
    if (task.kind !== "park" || robot.stage !== "fetch") continue
    const vehicleId = task.vehicle.id
    if (entries.length === 0) {
      next = changeTask(releaseRobot(next, robot), task.id, {
        status: "queued",
        robotId: null,
        note: "Chờ cổng vào mở",
      })
      next = report(
        next,
        "danger",
        "Không còn cổng vào nào mở",
        `${vehicleId} chờ ngoài cổng, ${robot.id} được giải phóng.`
      )
      continue
    }
    const [other] = entries
    next = changeTask(next, task.id, { gateId: other })
    next = changeVehicle(next, vehicleId, {
      place: { kind: "queue", gateId: other },
    })
    next = markReroute(next, robot)
    next = report(
      next,
      "warning",
      `${vehicleId} chuyển sang cổng ${other}`,
      `${robot.id} tính lại đường để đón xe.`
    )
  }
  return next
}

function markReroute(state, robot) {
  return changeRobot(
    {
      ...state,
      totals: { ...state.totals, replans: state.totals.replans + 1 },
    },
    robot.id,
    {
      route: [robot.node],
      mission: null,
      stuckVersion: null,
      oldRoute: { nodes: robot.route, until: state.tick + 12 },
    }
  )
}

function redirectExit(state, robot, gateId) {
  const task = findTask(state, robot.taskId)
  if (task.kind === "park" && !task.isCancelling) return state
  const lot = lotOf(state.map)
  if (robot.tail === nodeId(lot.findGate(gateId).cell)) return state
  const next = sendOut(markReroute(state, robot), robot, "Đổi cổng ra")
  const chosen = findTask(next, task.id).gateId
  return report(
    next,
    chosen ? "warning" : "danger",
    chosen ? `${robot.id} đổi sang cổng ${chosen}` : "Không còn cổng ra nào mở",
    chosen ? "Tính lại đường ra." : `${robot.id} dừng lại chờ cổng mở.`
  )
}

export function openGate(state, gateId) {
  if (!state.closedGates.includes(gateId)) return state
  return report(
    touchWorld({
      ...state,
      closedGates: state.closedGates.filter((id) => id !== gateId),
    }),
    "info",
    `Cổng ${gateId} mở lại`,
    "Các nhiệm vụ đang chờ cổng sẽ tiếp tục."
  )
}

export function takeSlot(state, slotId) {
  const isHeld =
    state.occupied.includes(slotId) ||
    state.vehicles.some(
      ({ place }) => place.kind === "slot" && place.slotId === slotId
    )
  if (isHeld) return state
  const next = touchWorld({ ...state, occupied: [...state.occupied, slotId] })
  const task = next.tasks.find(
    (item) =>
      item.kind === "park" &&
      item.status === "active" &&
      item.slotId === slotId &&
      !item.isCancelling
  )
  return task
    ? reassignSlot(next, task, `${slotId} vừa bị xe khác chiếm`)
    : report(
        next,
        "info",
        `${slotId} vừa có xe khác vào`,
        "Chưa nhiệm vụ nào dùng ô này."
      )
}

export function breakRobot(state, robotId, duration) {
  const robot = state.robots.find(({ id }) => id === robotId)
  if (!robot || robot.isDown) return state
  const task = findTask(state, robot.taskId)
  let next = touchWorld(state)
  const isCarrying = robot.vehicleId !== null
  if (task && !isCarrying) {
    next = changeTask(releaseRobot(next, robot), task.id, {
      status: "queued",
      robotId: null,
      note: "Chờ robot khác",
    })
  }
  next = changeRobot(next, robotId, {
    isDown: true,
    recoversAt: duration === null ? null : state.tick + duration,
    status: "error",
    note: "Ngừng hoạt động",
    route: [robot.node],
  })
  const plan = isCarrying
    ? `${robot.vehicleId} đứng chờ cùng robot, các robot khác đi vòng.`
    : task
      ? `Giao lại ${task.id} cho robot khác.`
      : "Robot này chưa có nhiệm vụ."
  const recovery = duration === null ? "" : ` Tự hồi phục sau ${duration} nhịp.`
  return report(
    next,
    "danger",
    `${robotId} ngừng hoạt động`,
    `${plan}${recovery}`
  )
}

export function listNarrowRuns(lot) {
  const directions = [
    [1, 0],
    [0, 1],
  ]
  return directions.flatMap(([dx, dy]) =>
    lot.cells.flatMap((cell) => {
      const before = [cell[0] - dx, cell[1] - dy]
      if (!lot.isNarrow(cell) || lot.isNarrow(before)) return []
      const run = []
      let next = cell
      while (lot.isNarrow(next)) {
        run.push(next)
        next = [next[0] + dx, next[1] + dy]
      }
      if (run.length < 2 || !lot.isDrivable(before) || !lot.isDrivable(next)) {
        return []
      }
      return [
        {
          nodes: run.map(nodeId),
          middle: nodeId(run[Math.floor(run.length / 2)]),
          ends: [nodeId(before), nodeId(next)],
        },
      ]
    })
  )
}

export function nextTaskNumber(tasks) {
  return tasks.reduce(
    (highest, { id }) => Math.max(highest, Number(id.slice(1)) || 0),
    0
  )
}

export function stageDuel(state) {
  const lot = lotOf(state.map)
  const free = state.robots.filter(
    (robot) => !isImmobile(robot) && robot.vehicleId === null
  )
  const runs = listNarrowRuns(lot)
  if (free.length < 2 || runs.length === 0) {
    return report(
      state,
      "info",
      "Chưa tạo được tình huống lối hẹp",
      runs.length === 0
        ? "Bản đồ không có lối hẹp nào."
        : "Cần ít nhất hai robot không bận dẫn xe."
    )
  }
  let best = null
  for (const run of runs) {
    const graph = buildGraph(lot, {
      blocked: new Set([
        ...state.obstacles.map(({ cell }) => nodeId(cell)),
        ...run.nodes,
      ]),
      narrowCost: 1,
    })
    const reach = free
      .filter(({ node }) => !run.nodes.includes(node))
      .map((robot) => ({ robot, costs: measureCosts(graph, robot.node) }))
    for (const first of reach) {
      for (const second of reach) {
        if (first === second) continue
        const arrivals = [
          first.costs.get(run.ends[0]) ?? Infinity,
          second.costs.get(run.ends[1]) ?? Infinity,
        ]
        const latest = Math.max(...arrivals)
        if (
          Number.isFinite(latest) &&
          (!best || latest < Math.max(...best.arrivals))
        ) {
          best = {
            first: first.robot,
            second: second.robot,
            run,
            arrivals,
          }
        }
      }
    }
  }
  if (!best) {
    return report(
      state,
      "info",
      "Chưa tạo được tình huống lối hẹp",
      "Không robot nào tới được hai đầu lối hẹp."
    )
  }
  const { first, second, run, arrivals } = best
  const latest = Math.max(...arrivals)
  let next = state
  const firstNumber = nextTaskNumber(state.tasks)
  const orders = [
    [first, run.ends[1]],
    [second, run.ends[0]],
  ]
  orders.forEach(([robot, target], index) => {
    const task = findTask(next, robot.taskId)
    if (task) {
      next = changeTask(releaseRobot(next, robot), task.id, {
        status: "queued",
        robotId: null,
        note: "Chờ robot",
      })
    }
    const spec = {
      id: `T${firstNumber + index + 1}`,
      kind: "move",
      priority: 2,
      robotId: robot.id,
      gateId: null,
      slotId: null,
      target: cellOf(target),
      vehicle: null,
    }
    const startsAt = state.tick + latest - arrivals[index]
    next = changeTask(withTask(next, spec), spec.id, {
      via: run.middle,
      startsAt,
      status: "active",
      note: "Đang qua lối hẹp",
    })
    next = changeRobot(next, robot.id, {
      taskId: spec.id,
      stage: "travel",
      route: [robot.node],
      mission: null,
      stuckVersion: null,
    })
  })
  return report(
    next,
    "warning",
    `${first.id} và ${second.id} cùng cần một lối hẹp`,
    "Hai robot đi ngược chiều nhau, chỉ một robot qua được mỗi lần."
  )
}

export function applyIncident(state, incident) {
  const { kind, cell, gateId, slotId, robotId, duration } = incident
  switch (kind) {
    case "gate-closed":
      return gateId ? closeGate(state, gateId) : state
    case "slot-taken":
      return slotId ? takeSlot(state, slotId) : state
    case "robot-down":
      return robotId
        ? breakRobot(
            state,
            robotId,
            duration === undefined ? DEFAULT_DURATION["robot-down"] : duration
          )
        : state
    case "narrow-duel":
      return stageDuel(state)
    default:
      return cell ? placeObstacle(state, incident, cell) : state
  }
}

export function fireIncidents(initial) {
  const due = initial.pending.filter(({ at }) => at <= initial.tick)
  const later = initial.pending.filter(({ at }) => at > initial.tick)
  return due.reduce(applyIncident, { ...initial, pending: later })
}

export function retryExits(initial) {
  if (openGateIds(initial, "exit").length === 0) return initial
  return initial.robots.reduce((state, robot) => {
    const task = findTask(state, robot.taskId)
    const isWaiting =
      task !== null &&
      robot.stage === "deliver" &&
      (task.kind === "leave" || task.isCancelling) &&
      !task.gateId
    return isWaiting ? sendOut(state, robot, "Đang đưa xe ra cổng") : state
  }, initial)
}
