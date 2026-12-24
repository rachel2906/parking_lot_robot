import {
  estimateDistance,
  manhattan,
  searchPath,
} from "@/solver/demo/path-search"
import { comparePriority, PriorityQueue } from "@/solver/demo/priority-queue"

const MAX_STEPS = 260

function withoutNodes(graph, blocked) {
  return Object.fromEntries(
    Object.entries(graph)
      .filter(([node]) => !blocked.has(node))
      .map(([node, edges]) => [
        node,
        edges.filter(([neighbor]) => !blocked.has(neighbor)),
      ])
  )
}

function createReplanner(problem) {
  const blocked = new Set()
  let route = []

  return {
    replan(node, discovered) {
      discovered.forEach((item) => blocked.add(item))
      const isStillValid =
        route.includes(node) && !route.some((item) => blocked.has(item))
      if (isStillValid) return []
      const result = searchPath("a-star", {
        kind: "path",
        graph: withoutNodes(problem.graph, blocked),
        start: node,
        goals: [problem.goal],
        heuristic: problem.heuristic,
        heuristicWeight: 1,
      })
      route = result.path
      return result.steps.map((step) => step.expanded)
    },
    next(node) {
      return route[route.indexOf(node) + 1] ?? null
    },
    plan(node) {
      return route.slice(Math.max(route.indexOf(node), 0))
    },
  }
}

function createLearner(problem) {
  const blocked = new Set()
  const estimates = new Map()
  let chosen = null
  const estimate = (node) =>
    estimates.get(node) ??
    estimateDistance(problem.heuristic, node, problem.goal)

  return {
    replan(node, discovered) {
      discovered.forEach((item) => blocked.add(item))
      let best = Infinity
      chosen = null
      for (const [neighbor, cost] of problem.graph[node] ?? []) {
        if (blocked.has(neighbor)) continue
        const value = cost + estimate(neighbor)
        if (value < best) {
          best = value
          chosen = neighbor
        }
      }
      estimates.set(node, Math.max(best, estimate(node)))
      return [node]
    },
    next: () => chosen,
    plan: (node) => (chosen ? [node, chosen] : [node]),
  }
}

function reverseEdges(graph) {
  const reversed = new Map()
  for (const [node, edges] of Object.entries(graph)) {
    for (const [neighbor] of edges) {
      reversed.set(neighbor, [...(reversed.get(neighbor) ?? []), node])
    }
  }
  return reversed
}

function createDStarLite(problem) {
  const { graph, goal, heuristic } = problem
  const predecessors = reverseEdges(graph)
  const blocked = new Set()
  const settled = new Map()
  const lookahead = new Map([[goal, 0]])
  const queue = new PriorityQueue()
  const queuedKeys = new Map()
  let keyModifier = 0
  let origin = problem.start
  let lastOrigin = problem.start

  const settledCost = (node) => settled.get(node) ?? Infinity
  const lookaheadCost = (node) => lookahead.get(node) ?? Infinity

  function keyOf(node) {
    const base = Math.min(settledCost(node), lookaheadCost(node))
    return [
      base + estimateDistance(heuristic, origin, node) + keyModifier,
      base,
    ]
  }

  function enqueue(node) {
    const key = keyOf(node)
    queuedKeys.set(node, key)
    queue.push(node, ...key)
  }

  function openEdges(node) {
    return blocked.has(node)
      ? []
      : (graph[node] ?? []).filter(([neighbor]) => !blocked.has(neighbor))
  }

  function updateNode(node) {
    if (node !== goal) {
      lookahead.set(
        node,
        openEdges(node).reduce(
          (best, [neighbor, cost]) =>
            Math.min(best, cost + settledCost(neighbor)),
          Infinity
        )
      )
    }
    queuedKeys.delete(node)
    if (settledCost(node) !== lookaheadCost(node)) enqueue(node)
  }

  function dropStaleEntries() {
    for (;;) {
      const top = queue.peek()
      if (!top) return
      const current = queuedKeys.get(top.value)
      if (current && comparePriority(current, top.priority) === 0) return
      queue.pop()
    }
  }

  function settle() {
    const expanded = []
    for (;;) {
      dropStaleEntries()
      const top = queue.peek()
      const isDone =
        !top ||
        (comparePriority(top.priority, keyOf(origin)) >= 0 &&
          lookaheadCost(origin) === settledCost(origin))
      if (isDone) return expanded
      const node = top.value
      queue.pop()
      queuedKeys.delete(node)
      if (comparePriority(top.priority, keyOf(node)) < 0) {
        enqueue(node)
        continue
      }
      expanded.push(node)
      const affected = predecessors.get(node) ?? []
      if (settledCost(node) > lookaheadCost(node)) {
        settled.set(node, lookaheadCost(node))
        affected.forEach(updateNode)
      } else {
        settled.set(node, Infinity)
        ;[node, ...affected].forEach(updateNode)
      }
    }
  }

  function bestNeighbor(node) {
    let best = null
    let bestCost = Infinity
    for (const [neighbor, cost] of openEdges(node)) {
      const value = cost + settledCost(neighbor)
      if (value < bestCost) {
        bestCost = value
        best = neighbor
      }
    }
    return best
  }

  enqueue(goal)

  return {
    replan(node, discovered) {
      origin = node
      if (discovered.length > 0) {
        keyModifier += estimateDistance(heuristic, lastOrigin, origin)
        lastOrigin = origin
        for (const item of discovered) {
          blocked.add(item)
          ;[item, ...(predecessors.get(item) ?? [])].forEach(updateNode)
        }
      }
      return settle()
    },
    next: bestNeighbor,
    plan(node) {
      const route = [node]
      let current = node
      while (current && current !== goal && route.length < 200) {
        current = bestNeighbor(current)
        if (!current || route.includes(current)) return route
        route.push(current)
      }
      return route
    },
  }
}

const PLANNERS = {
  "online-lrta": createLearner,
  "d-star-lite": createDStarLite,
  "replan-a-star": createReplanner,
}

export function createPlanner(algorithm, problem) {
  return PLANNERS[algorithm](problem)
}

export function searchOnline(algorithm, problem) {
  const planner = createPlanner(algorithm, problem)
  const seen = new Set()
  const steps = []
  let node = problem.start

  while (steps.length < MAX_STEPS) {
    const position = node
    const now = steps.length
    const discovered = problem.hiddenObstacles.filter(
      (obstacle) =>
        !seen.has(obstacle) &&
        obstacle !== position &&
        (problem.appearsAt[obstacle] ?? 0) <= now &&
        manhattan(position, obstacle) <= problem.sensorRadius
    )
    discovered.forEach((obstacle) => seen.add(obstacle))
    if (node === problem.goal) {
      steps.push({ node, discovered, expanded: [], plan: [node] })
      return { steps, reached: true }
    }
    const expanded = planner.replan(node, discovered)
    steps.push({ node, discovered, expanded, plan: planner.plan(node) })
    const next = planner.next(node)
    if (!next) return { steps, reached: false }
    node = next
  }

  return { steps, reached: false }
}
