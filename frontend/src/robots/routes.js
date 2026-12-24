import { buildGraph } from "@/lot/graph"
import { lotOf, nodeId } from "@/lot/layout"
import { planTimed } from "@/robots/space-time"
import { blockedNodes, findTask } from "@/robots/state"
import { directionOf } from "@/simulation/motion"
import { createPlanner, searchOnline } from "@/solver/demo/online-search"
import { searchPath } from "@/solver/demo/path-search"

export function goalOf(state, robot) {
  const task = findTask(state, robot.taskId)
  if (!task || !robot.stage || task.startsAt > state.tick) return null
  const lot = lotOf(state.map)
  const gateNode = (gateId) =>
    gateId ? nodeId(lot.findGate(gateId).cell) : null
  const accessNode = (slotId) =>
    slotId ? nodeId(lot.findSlot(slotId).access) : null
  const isLeaving = task.kind === "leave" || task.isCancelling

  switch (robot.stage) {
    case "travel":
      return {
        target: task.target ? nodeId(task.target) : null,
        via: task.via,
        isDropOff: false,
      }
    case "fetch":
      return {
        target:
          task.kind === "park"
            ? gateNode(task.gateId)
            : accessNode(task.slotId),
        via: null,
        isDropOff: false,
      }
    case "deliver":
      return {
        target: isLeaving ? gateNode(task.gateId) : accessNode(task.slotId),
        via: null,
        isDropOff: true,
      }
  }
}

export function isRouteUsable(graph, robot, goal) {
  const { route } = robot
  if (route.length < 2 || route[0] !== robot.node) return false
  for (let index = 1; index < route.length; index++) {
    const from = route[index - 1]
    const to = route[index]
    if (from !== to && !graph[from]?.some(([next]) => next === to)) return false
  }
  const end = route[route.length - 1]
  if (!goal.isDropOff) return end === goal.target
  return route.findLast((node) => node !== end) === goal.target
}

function hasReversal(route, tail) {
  if (tail && route[1] === tail) return true
  return route.some((node, index) => index > 1 && node === route[index - 2])
}

function extendPastDropOff(graph, path, tail) {
  const last = path[path.length - 1]
  const previous = path[path.length - 2] ?? tail
  const exits = (graph[last] ?? [])
    .map(([node]) => node)
    .filter((node) => node !== previous)
  if (exits.length === 0) return null
  const heading = previous ? directionOf(previous, last) : null
  const straight = exits.find((node) => directionOf(last, node) === heading)
  return [...path, straight ?? exits[0]]
}

function pathProblem(state, graph, from, to) {
  const { heuristic } = state.options.settings
  return {
    kind: "path",
    graph,
    start: from,
    goals: [to],
    heuristic,
    heuristicWeight: 1,
  }
}

function runAStar(state, graph, from, to) {
  const { path, steps } = searchPath(
    "a-star",
    pathProblem(state, graph, from, to)
  )
  const reached = new Set(steps.flatMap(({ added }) => added))
  return {
    route: path.length > 0 ? path : null,
    explored: reached.size + 1,
    expanded: steps.length,
    mission: null,
  }
}

function runDStarLite(state, robot, to) {
  const blocked = [...blockedNodes(state, robot.id)]
  const isSameMission = robot.mission?.goal === to
  const mission =
    robot.mission && isSameMission
      ? robot.mission
      : { start: robot.node, goal: to, baseBlocked: blocked, observations: [] }
  const known = new Set([
    ...mission.baseBlocked,
    ...mission.observations.flatMap(({ discovered }) => discovered),
  ])
  const discovered = blocked.filter((node) => !known.has(node))
  const nextMission = isSameMission
    ? {
        ...mission,
        observations: [
          ...mission.observations,
          { node: robot.node, discovered },
        ],
      }
    : mission
  const graph = buildGraph(lotOf(state.map), {
    blocked: new Set(mission.baseBlocked),
    narrowCost: state.options.settings.narrowCost,
  })
  if (!graph[mission.start] || !graph[to] || !graph[robot.node]) {
    return { route: null, explored: 0, expanded: 0, mission: null }
  }
  const planner = createPlanner("d-star-lite", {
    kind: "online",
    graph,
    start: mission.start,
    goal: to,
    hiddenObstacles: [],
    appearsAt: {},
    sensorRadius: 0,
    heuristic: state.options.settings.heuristic,
  })
  let expanded = planner.replan(mission.start, [])
  for (const observation of nextMission.observations) {
    expanded = planner.replan(observation.node, observation.discovered)
  }
  const route = planner.plan(robot.node)
  return {
    route: route[route.length - 1] === to ? route : null,
    explored: new Set(expanded).size,
    expanded: expanded.length,
    mission: nextMission,
  }
}

function runLearning(state, graph, from, to) {
  const { steps, reached } = searchOnline("online-lrta", {
    kind: "online",
    graph,
    start: from,
    goal: to,
    hiddenObstacles: [],
    appearsAt: {},
    sensorRadius: 0,
    heuristic: state.options.settings.heuristic,
  })
  const nodes = steps.map(({ node }) => node)
  return {
    route: reached ? nodes : null,
    explored: new Set(nodes).size,
    expanded: nodes.length,
    mission: null,
  }
}

function runSelected(state, graph, robot, target) {
  switch (state.options.replanner) {
    case "replan-a-star":
      return runAStar(state, graph, robot.node, target)
    case "d-star-lite":
      return runDStarLite(state, robot, target)
    case "online-lrta":
      return runLearning(state, graph, robot.node, target)
  }
}

export function findIdealRoute(state, graph, robot, goal) {
  const { target, via, isDropOff } = goal
  const isEscorting = robot.vehicleId !== null
  if (!target) return { route: null, explored: 0, expanded: 0, mission: null }

  if (!via) {
    const found = runSelected(state, graph, robot, target)
    const route =
      found.route && isDropOff
        ? extendPastDropOff(graph, found.route, robot.tail)
        : found.route
    if (route && !(isEscorting && hasReversal(route, robot.tail))) {
      return { ...found, route }
    }
  }
  const timed = planTimed(
    graph,
    { node: robot.node, tail: robot.tail, isEscorting },
    goal,
    null
  )
  return {
    route: timed?.route ?? null,
    explored: timed?.expanded ?? 0,
    expanded: timed?.expanded ?? 0,
    mission: null,
  }
}
