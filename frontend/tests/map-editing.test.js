import { describe, expect, it } from "vitest"

import { DEFAULT_SETTINGS } from "@/algorithms/settings"
import { lotOf } from "@/lot/layout"
import {
  addRobot,
  clearObjects,
  isValidMap,
  paintLane,
  paintWall,
  placeSlot,
  removeSlot,
  renameSlot,
  setSlotStatus,
  toggleGate,
  toggleObstacle,
  updateSlot,
} from "@/lot/map-editing"
import { parseMapFile } from "@/lot/map-library"
import { createRandomMapSetup, isEverythingConnected } from "@/lot/random-setup"
import { createSetup, findScenario } from "@/lot/scenarios"

import { createPlan } from "@/simulation/problems"
import { findCheapestPath } from "@/solver/demo/shortest-path"

const setup = createSetup(findScenario("open"), "guide")

function unwrap({ setup: next, refusal }) {
  if (!next) throw new Error(refusal)
  return next
}

function pathOf(current) {
  const plan = createPlan("guide", current, DEFAULT_SETTINGS)
  if (plan.kind !== "path") throw new Error("Không phải bài toán tìm đường")
  const { graph, start, goals } = plan.problem
  return findCheapestPath(graph, start, goals)
}

describe("map editor changes the data every algorithm reads", () => {
  it("a wall on the route forces a different path", () => {
    const before = pathOf(setup)
    const cell = before.path[4].split(",").map(Number)
    const after = pathOf(unwrap(paintWall(setup, cell)))
    expect(before.path).toContain(cell.join(","))
    expect(after.path).not.toContain(cell.join(","))
  })

  it("painting a road through an island opens a shortcut", () => {
    const cells = [
      [13, 11],
      [14, 11],
      [15, 11],
    ]
    const edited = cells.reduce(
      (current, cell) => unwrap(paintLane(current, cell, "both")),
      setup
    )
    const lot = lotOf(edited.map)
    expect(cells.every((cell) => lot.isDrivable(cell))).toBe(true)
    expect(isValidMap(edited.map)).toBe(true)
  })

  it("creates a two-cell slot next to a road and removes it again", () => {
    const opened = unwrap(paintLane(setup, [13, 11], "both"))
    const created = unwrap(placeSlot(opened, [14, 11], true))
    expect(created.map.slots).toHaveLength(setup.map.slots.length + 1)
    const slot = created.map.slots.at(-1)
    expect(created.occupied).toContain(slot.id)
    expect(isValidMap(created.map)).toBe(true)
    const removed = removeSlot(created, slot.id)
    expect(removed.map.slots).toHaveLength(setup.map.slots.length)
    expect(removed.occupied).not.toContain(slot.id)
  })

  it("refuses a slot that no road touches", () => {
    expect(placeSlot(setup, [14, 11], false).refusal).toContain("lối đi")
  })

  it("keeps gates on the left or right edge", () => {
    expect(toggleGate(setup, [6, 1], "entry").refusal).not.toBeNull()
    const added = unwrap(toggleGate(setup, [0, 8], "entry"))
    expect(added.map.gates.at(-1)).toMatchObject({ id: "E", role: "entry" })
  })

  it("drops everything that stood on a cell turned into a wall", () => {
    const blocked = unwrap(toggleObstacle(setup, [6, 4], "barrier"))
    const walled = unwrap(paintWall(blocked, [6, 4]))
    expect(walled.obstacles).toHaveLength(0)
    expect(paintWall(setup, setup.robots[0].cell).refusal).toContain("R1")
  })
})

describe("slot properties", () => {
  it("renames a slot everywhere it is used", () => {
    const renamed = unwrap(renameSlot(setup, "P51", "vip1"))
    expect(renamed.goal).toEqual({ kind: "slot", slotId: "VIP1" })
    expect(renameSlot(setup, "P51", "P01").refusal).toContain("P01")
  })

  it("does not park a car on the destination", () => {
    expect(setSlotStatus(setup, "P51", "occupied").refusal).toContain("đích")
  })

  it("feeds slot limits into the constraint problem", () => {
    const base = { ...setup, goal: { kind: "nearest-slot" } }
    const small = base.map.slots.reduce(
      (current, { id, kind }) =>
        kind === "large"
          ? updateSlot(current, id, { maxSize: "small" })
          : current,
      base
    )
    const plan = createPlan("allocate", small, DEFAULT_SETTINGS)
    if (plan.kind !== "constraint") throw new Error("Sai loại bài toán")
    expect(plan.problem.domains.V3).toEqual([])
    expect(plan.context.shortages.V3).toContain("quá nhỏ")
  })

  it("never offers a reserved slot", () => {
    const reserved = unwrap(setSlotStatus(setup, "P14", "reserved"))
    const plan = createPlan("allocate", reserved, DEFAULT_SETTINGS)
    if (plan.kind !== "constraint") throw new Error("Sai loại bài toán")
    expect(Object.values(plan.problem.domains).flat()).not.toContain("P14")
  })
})

describe("whole map actions", () => {
  it("clears objects but keeps roads, slots and gates", () => {
    const cleared = clearObjects(setup)
    expect(cleared.map).toBe(setup.map)
    expect([
      cleared.occupied,
      cleared.obstacles,
      cleared.robots,
      cleared.tasks,
    ]).toEqual([[], [], [], []])
  })

  it.each(Array.from({ length: 40 }, (_, index) => index * 37 + 1))(
    "random map %i is valid and connected",
    (seed) => {
      const random = createRandomMapSetup(seed)
      expect(isValidMap(random.map)).toBe(true)
      expect(isEverythingConnected(random)).toBe(true)
    }
  )

  it("survives saving to JSON and rejects broken files", () => {
    const file = JSON.stringify({ name: "Thử", setup })
    expect(parseMapFile(file)?.setup).toEqual(setup)
    expect(parseMapFile("{}")).toBeNull()
    const broken = { ...setup, map: { ...setup.map, rows: ["..."] } }
    expect(
      parseMapFile(JSON.stringify({ name: "Hỏng", setup: broken }))
    ).toBeNull()
  })

  it("stops at eight robots", () => {
    const cells = Array.from({ length: 9 }, (_, index) => [2 + index, 15])
    const results = cells.reduce(
      (state, cell) => {
        const result = addRobot(state.setup, cell)
        return result.setup
          ? { ...state, setup: result.setup }
          : { ...state, refusals: state.refusals + 1 }
      },
      { setup: { ...setup, robots: [] }, refusals: 0 }
    )
    expect(results.setup.robots).toHaveLength(8)
    expect(results.refusals).toBe(1)
  })
})
