import { cellOf, lotOf, nodeId } from "@/lot/layout"
import { coordinate } from "@/robots/coordinate"
import { expire, fireIncidents, retryExits } from "@/robots/incidents"
import { findTask, heldNodes, isImmobile } from "@/robots/state"
import { assignTasks, finishStages, resolveDeadEnds } from "@/robots/tasks"

import { directionOf, nearestTurn } from "@/simulation/motion"

const STALL_TICKS = 14

function moveRobots(state, held) {
  const lot = lotOf(state.map)
  const { narrowCost } = state.options.settings
  const blocked = new Set(state.obstacles.map(({ cell }) => nodeId(cell)))
  const claimed = new Map()
  const angles = new Map()
  const places = new Map()
  const totals = { ...state.totals }

  const robots = state.robots.map((robot) => {
    const next = isImmobile(robot) ? robot.node : (robot.route[1] ?? robot.node)
    const wantsToMove = next !== robot.node
    const isAllowed =
      !held.has(next) && !claimed.has(next) && !blocked.has(next)
    if (wantsToMove && isAllowed) {
      claimed.set(next, robot.id)
      totals.steps += 1
      totals.cost += lot.isNarrow(cellOf(next)) ? narrowCost : 1
      const heading = directionOf(robot.node, next)
      const tail = robot.vehicleId ? robot.node : null
      if (robot.vehicleId) {
        places.set(robot.vehicleId, robot.node)
        angles.set(robot.vehicleId, heading)
      }
      return {
        ...robot,
        node: next,
        tail,
        angle: nearestTurn(robot.angle, heading),
        route: robot.route.slice(1),
        steps: robot.steps + 1,
      }
    }
    const isBusy = robot.taskId !== null && !isImmobile(robot)
    if (isBusy) totals.waits += 1
    const isPlannedStop = !wantsToMove && robot.route.length > 1
    return {
      ...robot,
      route: isPlannedStop ? robot.route.slice(1) : robot.route,
      waits: robot.waits + (isBusy ? 1 : 0),
    }
  })

  return {
    ...state,
    robots,
    totals,
    vehicles: state.vehicles.map((vehicle) => {
      const node = places.get(vehicle.id)
      return node
        ? {
            ...vehicle,
            place: { kind: "lane", node },
            angle: nearestTurn(vehicle.angle, angles.get(vehicle.id)),
          }
        : vehicle
    }),
  }
}

function statusOf(state, robot, previous) {
  const task = findTask(state, robot.taskId)
  if (robot.isDown) return { status: "error", note: "Ngừng hoạt động" }
  if (robot.isPaused) return { status: "waiting", note: "Đang tạm dừng" }
  const hasMoved = previous !== undefined && previous.node !== robot.node
  if (!task) {
    if (hasMoved || robot.route.length > 1) {
      return { status: "moving", note: "Né đường cho robot khác" }
    }
    return robot.status === "completed"
      ? { status: "completed", note: robot.note }
      : { status: "idle", note: "Chờ nhiệm vụ" }
  }
  if (robot.stuckVersion === state.worldVersion) {
    return { status: "error", note: "Không có đường tới đích" }
  }
  if (hasMoved) return { status: "moving", note: task.note }
  if (task.startsAt > state.tick) {
    return { status: "waiting", note: "Đợi robot kia tới đầu lối hẹp" }
  }
  const isHandingOver = robot.route.length < 2
  return isHandingOver && task.gateId !== null
    ? { status: "moving", note: task.note }
    : {
        status: "waiting",
        note:
          task.gateId === null && task.kind === "leave"
            ? task.note
            : "Đang nhường đường",
      }
}

function settle(state, previous) {
  const hasMoved = state.robots.some((robot) => {
    const before = previous.robots.find(({ id }) => id === robot.id)
    return before && before.node !== robot.node
  })
  const hasChanged =
    hasMoved ||
    state.events.length !== previous.events.length ||
    state.worldVersion !== previous.worldVersion
  const quietTicks = hasChanged ? 0 : state.quietTicks + 1
  const isExpecting =
    state.pending.length > 0 ||
    state.tasks.some(
      ({ status, startsAt }) => status === "active" && startsAt > state.tick
    ) ||
    state.obstacles.some(({ until }) => until !== null) ||
    state.robots.some(({ isDown, recoversAt }) => isDown && recoversAt !== null)
  const hasWork = state.tasks.some(
    ({ status }) => status === "active" || status === "queued"
  )
  const isDone = !hasWork && !hasMoved
  const isStalled = quietTicks >= STALL_TICKS
  return {
    ...state,
    quietTicks,
    isSettled: !isExpecting && (isDone || isStalled),
  }
}

export function stepFleet(previous) {
  if (previous.isSettled) return previous
  const held = new Map(
    previous.robots.flatMap((robot) =>
      heldNodes(robot).map((node) => [node, robot.id])
    )
  )
  let state = { ...previous, tick: previous.tick + 1 }
  state = expire(state)
  state = fireIncidents(state)
  state = finishStages(state)
  state = resolveDeadEnds(state)
  state = retryExits(state)
  state = assignTasks(state)
  state = coordinate(state)
  state = moveRobots(state, held)
  state = {
    ...state,
    robots: state.robots.map((robot) => ({
      ...robot,
      ...statusOf(
        state,
        robot,
        previous.robots.find(({ id }) => id === robot.id)
      ),
    })),
  }
  return settle(state, previous)
}

export function findOverlap(state) {
  const holders = new Map()
  for (const robot of state.robots) {
    for (const node of heldNodes(robot)) {
      const other = holders.get(node)
      if (other) return `${other} và ${robot.id} cùng ở ${node}`
      holders.set(node, robot.id)
    }
  }
  return null
}
