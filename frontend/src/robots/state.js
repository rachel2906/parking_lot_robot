import { buildGraph } from "@/lot/graph"
import { lotOf, nodeId } from "@/lot/layout"

import { accentOf, lookOf } from "@/simulation/fleet"

import { parkedAngle } from "@/simulation/motion"

export const TASK_NAMES = {
  park: "Đỗ xe",
  leave: "Đưa xe ra",
  move: "Di chuyển",
}

const EMPTY_TOTALS = {
  explored: 0,
  expanded: 0,
  steps: 0,
  cost: 0,
  waits: 0,
  conflicts: 0,
  replans: 0,
  gamePositions: 0,
}

export function toFleetRobot({ id, cell, priority, isPaused = false }) {
  return {
    id,
    priority,
    accent: accentOf(id),
    node: nodeId(cell),
    angle: 0,
    status: "idle",
    note: isPaused ? "Đang tạm dừng" : "Chờ nhiệm vụ",
    isPaused,
    isDown: false,
    recoversAt: null,
    taskId: null,
    stage: null,
    route: [nodeId(cell)],
    vehicleId: null,
    tail: null,
    oldRoute: null,
    mission: null,
    stuckVersion: null,
    steps: 0,
    waits: 0,
  }
}

export function withTask(state, spec) {
  const lot = lotOf(state.map)
  const task = {
    ...spec,
    status: "queued",
    note: "Chờ robot",
    via: null,
    startsAt: 0,
    isCancelling: false,
  }
  if (spec.kind === "move" || !spec.vehicle) {
    return { ...state, tasks: [...state.tasks, task] }
  }
  const base = {
    id: spec.vehicle.id,
    spec: spec.vehicle,
    look: lookOf(spec.vehicle),
  }
  if (spec.kind === "park") {
    const gateId = spec.gateId ?? ""
    return {
      ...state,
      tasks: [...state.tasks, task],
      vehicles: [
        ...state.vehicles,
        { ...base, place: { kind: "queue", gateId }, angle: 0 },
      ],
    }
  }
  const slotId = spec.slotId
  const known = state.vehicles.find(
    ({ place }) => place.kind === "slot" && place.slotId === slotId
  )
  if (known) {
    return {
      ...state,
      tasks: [...state.tasks, { ...task, vehicle: known.spec }],
    }
  }
  if (!slotId || !state.occupied.includes(slotId)) {
    return {
      ...state,
      tasks: [
        ...state.tasks,
        { ...task, status: "failed", note: `${slotId ?? "Ô này"} không có xe` },
      ],
    }
  }
  return {
    ...state,
    tasks: [...state.tasks, task],
    occupied: state.occupied.filter((id) => id !== slotId),
    vehicles: [
      ...state.vehicles,
      {
        ...base,
        place: { kind: "slot", slotId },
        angle: parkedAngle(lot.findSlot(slotId)) + 180,
      },
    ],
  }
}

export function createFleet(setup, options) {
  const empty = {
    tick: 0,
    map: setup.map,
    options,
    robots: setup.robots.map(toFleetRobot),
    vehicles: [],
    tasks: [],
    occupied: setup.occupied,
    reserved: setup.reserved,
    obstacles: setup.obstacles.map((obstacle) => ({
      ...obstacle,
      until: null,
    })),
    closedGates: setup.closedGates,
    pending: [...setup.incidents].sort((a, b) => a.at - b.at),
    events: [],
    conflicts: [],
    totals: EMPTY_TOTALS,
    worldVersion: 0,
    quietTicks: 0,
    isSettled: false,
  }
  return setup.tasks.reduce(withTask, empty)
}

export function findTask(state, taskId) {
  return state.tasks.find(({ id }) => id === taskId) ?? null
}

export function isImmobile({ isPaused, isDown }) {
  return isPaused || isDown
}

export function heldNodes({ node, tail }) {
  return tail ? [node, tail] : [node]
}

export function report(state, tone, title, detail) {
  const { tick, events } = state
  return {
    ...state,
    events: [
      ...events,
      { id: `${tick}-${events.length}`, at: tick, tone, title, detail },
    ],
  }
}

export function changeRobot(state, robotId, change) {
  return {
    ...state,
    robots: state.robots.map((robot) =>
      robot.id === robotId ? { ...robot, ...change } : robot
    ),
  }
}

export function changeTask(state, taskId, change) {
  return {
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === taskId ? { ...task, ...change } : task
    ),
  }
}

export function changeVehicle(state, vehicleId, change) {
  return {
    ...state,
    vehicles: state.vehicles.map((vehicle) =>
      vehicle.id === vehicleId ? { ...vehicle, ...change } : vehicle
    ),
  }
}

export function blockedNodes(state, exceptRobotId) {
  const blocked = new Set(state.obstacles.map(({ cell }) => nodeId(cell)))
  for (const robot of state.robots) {
    if (!isImmobile(robot) || robot.id === exceptRobotId) continue
    heldNodes(robot).forEach((node) => blocked.add(node))
  }
  return blocked
}

export function laneGraph(state, blocked = blockedNodes(state)) {
  return buildGraph(lotOf(state.map), {
    blocked,
    narrowCost: state.options.settings.narrowCost,
  })
}

export function graphAhead(state, robot) {
  const graph = laneGraph(state, blockedNodes(state, robot.id))
  const { node, tail } = robot
  if (!tail) return graph
  return {
    ...graph,
    [node]: (graph[node] ?? []).filter(([next]) => next !== tail),
  }
}

export function isSlotTaken(state, slotId, exceptTaskId) {
  return (
    state.occupied.includes(slotId) ||
    state.reserved.includes(slotId) ||
    state.vehicles.some(
      ({ place }) => place.kind === "slot" && place.slotId === slotId
    ) ||
    state.tasks.some(
      (task) =>
        task.id !== exceptTaskId &&
        task.kind === "park" &&
        task.status === "active" &&
        task.slotId === slotId
    )
  )
}
