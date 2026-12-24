import { searchPath } from "@/solver/demo/path-search"

export function findCheapestPath(graph, start, goals) {
  return searchPath("ucs", {
    kind: "path",
    graph,
    start,
    goals,
    heuristic: "manhattan",
    heuristicWeight: 1,
  })
}

export function measureCosts(graph, start) {
  const costs = new Map([[start, 0]])
  const { steps } = findCheapestPath(graph, start, [])
  for (const { expanded } of steps) {
    const base = costs.get(expanded) ?? 0
    for (const [neighbor, cost] of graph[expanded] ?? []) {
      const known = costs.get(neighbor) ?? Infinity
      if (base + cost < known) costs.set(neighbor, base + cost)
    }
  }
  return costs
}
