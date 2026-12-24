import { describe, expect, it } from "vitest"

import { findFunction } from "@/algorithms/catalog"
import { DEFAULT_SETTINGS } from "@/algorithms/settings"
import { cellOf } from "@/lot/layout"

import { createPreset } from "@/simulation/preset"
import { createPlan } from "@/simulation/problems"
import { simulate } from "@/simulation/simulate"
import { createSolver } from "@/solver/solver"

const solver = createSolver(undefined)
const ALGORITHMS = findFunction("adapt").algorithms.map(({ id }) => id)
const base = { ...createPreset("adapt", "open"), obstacles: [] }

function runWith(algorithm, change) {
  const plan = createPlan("adapt", { ...base, ...change }, DEFAULT_SETTINGS)
  return simulate(plan, algorithm, solver)
}

describe.each(ALGORITHMS)("%s reacts to incidents", (algorithm) => {
  it("keeps the part already driven and avoids the new barrier", async () => {
    const calm = await runWith(algorithm, {})
    const at = 6
    const blockedNode = calm.path[at + 4]
    const incident = {
      id: "I1",
      kind: "barrier",
      at,
      cell: cellOf(blockedNode),
    }
    const changed = await runWith(algorithm, { incidents: [incident] })
    expect(changed.path.slice(0, at)).toEqual(calm.path.slice(0, at))
    expect(changed.path.slice(at)).not.toContain(blockedNode)
    expect(changed.isSuccess).toBe(true)
    const last = changed.frames.at(-1)
    expect(last.events.some(({ tone }) => tone === "warning")).toBe(true)
  })

  it("switches to another slot when the target is taken", async () => {
    const incident = {
      id: "I1",
      kind: "slot-taken",
      at: 5,
      slotId: "P51",
    }
    const outcome = await runWith(algorithm, { incidents: [incident] })
    expect(outcome.isSuccess).toBe(true)
    expect(outcome.headline).not.toContain("P51")
  })

  it("switches to another exit when the gate closes", async () => {
    const outcome = await runWith(algorithm, {
      goal: { kind: "gate", gateId: "C" },
      incidents: [{ id: "I1", kind: "gate-closed", at: 5, gateId: "C" }],
    })
    expect(outcome.isSuccess).toBe(true)
    expect(outcome.headline).toContain("cổng D")
  })

  it("stops when no replacement is left", async () => {
    const outcome = await runWith(algorithm, {
      goal: { kind: "gate", gateId: "C" },
      closedGates: ["D"],
      incidents: [{ id: "I1", kind: "gate-closed", at: 5, gateId: "C" }],
    })
    expect(outcome.isSuccess).toBe(false)
  })
})

describe("old and new route", () => {
  it("shows both after a detour", async () => {
    const calm = await runWith("d-star-lite", {})
    const outcome = await runWith("d-star-lite", {
      incidents: [
        { id: "I1", kind: "broken-car", at: 4, cell: cellOf(calm.path[9]) },
      ],
    })
    const detour = outcome.frames.find(({ oldRoutes }) => oldRoutes.length > 0)
    expect(detour?.routes).toHaveLength(1)
    expect(detour?.oldRoutes[0].nodes).not.toEqual(detour?.routes[0].nodes)
  })
})
