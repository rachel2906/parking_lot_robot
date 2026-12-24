import { DEFAULT_SETTINGS } from "@/algorithms/settings"
import { cellOf } from "@/lot/layout"
import { createSetup, findScenario } from "@/lot/scenarios"

import { createPlan } from "@/simulation/problems"
import { searchPath } from "@/solver/demo/path-search"

export function withSurprise(functionId, setup) {
  const obstacles = setup.obstacles.filter(({ isSurprise }) => !isSurprise)
  if (functionId !== "adapt" || obstacles.length > 0) {
    return { ...setup, obstacles }
  }
  try {
    const plan = createPlan("adapt", { ...setup, obstacles }, DEFAULT_SETTINGS)
    if (plan.kind !== "online") return { ...setup, obstacles }
    const { graph, start, goal, heuristic } = plan.problem
    const { path } = searchPath("a-star", {
      kind: "path",
      graph,
      start,
      goals: [goal],
      heuristic,
      heuristicWeight: 1,
    })
    const spot = path[Math.floor(path.length * 0.5)]
    if (!spot || path.length < 8) return { ...setup, obstacles }
    return {
      ...setup,
      obstacles: [{ cell: cellOf(spot), kind: "broken-car", isSurprise: true }],
    }
  } catch {
    return { ...setup, obstacles }
  }
}

export function createPreset(functionId, scenarioId) {
  return withSurprise(
    functionId,
    createSetup(findScenario(scenarioId), functionId)
  )
}
