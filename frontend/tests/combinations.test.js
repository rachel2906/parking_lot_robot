import { describe, expect, it } from "vitest"

import { FUNCTIONS } from "@/algorithms/catalog"
import { DEFAULT_SETTINGS } from "@/algorithms/settings"
import { SCENARIOS } from "@/lot/scenarios"

import { createPreset } from "@/simulation/preset"
import { createPlan } from "@/simulation/problems"
import { simulate } from "@/simulation/simulate"

import { createSolver } from "@/solver/solver"

import v2Results from "./v2-results.json"

const solver = createSolver(undefined)

const COMBINATIONS = FUNCTIONS.flatMap((lotFunction) =>
  SCENARIOS.flatMap((scenario) =>
    lotFunction.algorithms.map((algorithm) => [
      lotFunction.id,
      scenario.id,
      algorithm.id,
      lotFunction,
    ])
  )
)

const V2_COLUMNS = {
  path: ["expanded", "cost"],
  assignment: ["cost", "expanded"],
  constraint: ["explored", "cost"],
  online: ["length", "expanded"],
  game: ["explored", "expanded"],
}

function closestPair(frame) {
  const cars = frame.cars.filter(({ phase }) => phase === "driving")
  let closest = Infinity
  cars.forEach((car, index) =>
    cars.slice(index + 1).forEach((other) => {
      closest = Math.min(
        closest,
        Math.abs(car.x - other.x) + Math.abs(car.y - other.y)
      )
    })
  )
  return closest
}

describe("every function on every scenario matches version 2", () => {
  it.each(COMBINATIONS)("%s / %s / %s", async (...combination) => {
    const [functionId, scenarioId, algorithm, { problemKind }] = combination
    const plan = createPlan(
      functionId,
      createPreset(functionId, scenarioId),
      DEFAULT_SETTINGS
    )
    const outcome = await simulate(plan, algorithm, solver)
    for (const frame of outcome.frames) {
      expect(closestPair(frame)).toBeGreaterThanOrEqual(1)
    }
    const known = v2Results.find(
      ([f, s, a]) => f === functionId && s === scenarioId && a === algorithm
    )
    const values = V2_COLUMNS[problemKind].map((key) => outcome.metrics[key])
    expect([outcome.isSuccess, values]).toEqual(known?.slice(3))
  })
})
