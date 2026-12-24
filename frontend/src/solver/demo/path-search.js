import { cellOf } from "@/lot/layout"

import { PriorityQueue } from "@/solver/demo/priority-queue"

const HEURISTICS = {
  manhattan: (dx, dy) => dx + dy,
  euclidean: (dx, dy) => Math.hypot(dx, dy),
  chebyshev: (dx, dy) => Math.max(dx, dy),
}

export function estimateDistance(heuristic, a, b) {
  const [ax, ay] = cellOf(a)
  const [bx, by] = cellOf(b)
  return HEURISTICS[heuristic](Math.abs(ax - bx), Math.abs(ay - by))
}

export function manhattan(a, b) {
  return estimateDistance("manhattan", a, b)
}

function tracePath(parents, end) {
  const path = []
  let node = end
  while (node !== null) {
    path.unshift(node)
    node = parents.get(node) ?? null
  }
  return path
}

export function pathCost(graph, path) {
  let total = 0
  for (let index = 1; index < path.length; index++) {
    const edge = graph[path[index - 1]]?.find(([node]) => node === path[index])
    total += edge?.[1] ?? Infinity
  }
  return total
}

function searchUnweighted({ graph, start, goals }, order) {
  const goalSet = new Set(goals)
  const parents = new Map([[start, null]])
  const explored = new Set()
  const frontier = [start]
  const steps = []

  while (frontier.length > 0) {
    const node = order === "queue" ? frontier.shift() : frontier.pop()
    if (explored.has(node)) continue
    explored.add(node)
    if (goalSet.has(node)) {
      steps.push({ expanded: node, added: [] })
      const path = tracePath(parents, node)
      return { steps, path, cost: pathCost(graph, path) }
    }
    const added = []
    for (const [neighbor] of graph[node] ?? []) {
      if (explored.has(neighbor)) continue
      if (order === "queue" && parents.has(neighbor)) continue
      parents.set(neighbor, node)
      frontier.push(neighbor)
      added.push(neighbor)
    }
    steps.push({ expanded: node, added })
  }

  return { steps, path: [], cost: null }
}

function searchWeighted(
  { graph, start, goals, heuristic, heuristicWeight },
  priority
) {
  const goalSet = new Set(goals)
  const estimate = (node) =>
    heuristicWeight *
    goals.reduce(
      (best, goal) => Math.min(best, estimateDistance(heuristic, node, goal)),
      Infinity
    )
  const parents = new Map([[start, null]])
  const costs = new Map([[start, 0]])
  const explored = new Set()
  const frontier = new PriorityQueue()
  const steps = []
  let sequence = 0
  frontier.push(start, ...priority(0, estimate(start)), 0)

  while (frontier.size > 0) {
    const node = frontier.pop()
    if (explored.has(node)) continue
    explored.add(node)
    if (goalSet.has(node)) {
      steps.push({ expanded: node, added: [] })
      const path = tracePath(parents, node)
      return { steps, path, cost: pathCost(graph, path) }
    }
    const added = []
    for (const [neighbor, stepCost] of graph[node] ?? []) {
      if (explored.has(neighbor)) continue
      const cost = costs.get(node) + stepCost
      const known = costs.get(neighbor)
      if (known !== undefined && known <= cost) continue
      if (known === undefined) added.push(neighbor)
      costs.set(neighbor, cost)
      parents.set(neighbor, node)
      sequence += 1
      frontier.push(neighbor, ...priority(cost, estimate(neighbor)), -sequence)
    }
    steps.push({ expanded: node, added })
  }

  return { steps, path: [], cost: null }
}

export function searchPath(algorithm, problem) {
  switch (algorithm) {
    case "bfs":
      return searchUnweighted(problem, "queue")
    case "dfs":
      return searchUnweighted(problem, "stack")
    case "ucs":
      return searchWeighted(problem, (cost) => [cost])
    case "greedy":
      return searchWeighted(
        { ...problem, heuristicWeight: 1 },
        (_, estimate) => [estimate]
      )
    case "a-star":
      return searchWeighted(problem, (cost, estimate) => [
        cost + estimate,
        estimate,
      ])
  }
}
