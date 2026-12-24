import { describe, expect, it } from "vitest"

import { DEFAULT_SETTINGS } from "@/algorithms/settings"
import { buildGraph } from "@/lot/graph"
import { lotOf, nodeId } from "@/lot/layout"
import { DEFAULT_MAP } from "@/lot/map-builder"
import { createRandom } from "@/lot/random"
import {
  createRandomMapSetup,
  createRandomSetup,
  placeRobots,
} from "@/lot/random-setup"
import { createSetup, findScenario } from "@/lot/scenarios"

import { createVehicle } from "@/lot/vehicles"
import {
  addFleetRobot,
  addFleetTask,
  cancelTask,
  removeFleetRobot,
  setRobotPaused,
} from "@/robots/commands"
import { createFleet, heldNodes } from "@/robots/state"
import { stepFleet } from "@/robots/step"

const OPTIONS = {
  replanner: "replan-a-star",
  arbitration: "priority",
  settings: DEFAULT_SETTINGS,
}
const REPLANNERS = ["replan-a-star", "d-star-lite", "online-lrta"]
const ARBITRATIONS = ["priority", "minimax", "alpha-beta"]

function emptySetup(change = {}) {
  return {
    ...createSetup(findScenario("open"), "scan"),
    occupied: [],
    robots: [],
    tasks: [],
    ...change,
  }
}

function moveTask(id, robotId, target) {
  return {
    id,
    kind: "move",
    priority: 1,
    robotId,
    gateId: null,
    slotId: null,
    target,
    vehicle: null,
  }
}

function parkTask(id, change = {}) {
  return {
    id,
    kind: "park",
    priority: 1,
    robotId: null,
    gateId: "A",
    slotId: null,
    target: null,
    vehicle: createVehicle(`V${id.slice(1)}`),
    ...change,
  }
}

function findViolation(before, after) {
  const graph = buildGraph(lotOf(after.map), {
    blocked: new Set(),
    narrowCost: 3,
  })
  const holders = new Map()
  for (const robot of after.robots) {
    for (const node of heldNodes(robot)) {
      const other = holders.get(node)
      if (other) return `${other} và ${robot.id} cùng ở ${node}`
      holders.set(node, robot.id)
    }
  }
  const heldBefore = new Set(before.robots.flatMap(heldNodes))
  for (const robot of after.robots) {
    const previous = before.robots.find(({ id }) => id === robot.id)
    if (!previous || previous.node === robot.node) continue
    if (heldBefore.has(robot.node)) return `${robot.id} vào ô chưa trống`
    const isLegal = graph[previous.node].some(([next]) => next === robot.node)
    if (!isLegal) return `${robot.id} đi sai luật tới ${robot.node}`
    if (robot.vehicleId && robot.tail !== previous.node) {
      return `xe không đi theo ${robot.id}`
    }
    if (after.obstacles.some(({ cell }) => nodeId(cell) === robot.node)) {
      return `${robot.id} đi vào vật cản`
    }
  }
  const slots = after.vehicles.flatMap(({ place }) =>
    place.kind === "slot" ? place.slotId : []
  )
  if (new Set(slots).size !== slots.length) return "hai xe cùng một ô đỗ"
  if (slots.some((slotId) => after.occupied.includes(slotId))) {
    return "đỗ vào ô đã có xe"
  }
  return null
}

function run(state, limit = 500) {
  let current = state
  while (!current.isSettled && current.tick < limit) {
    const next = stepFleet(current)
    expect(findViolation(current, next)).toBeNull()
    current = next
  }
  return current
}

function randomTeam(seed) {
  const random = createRandom(seed * 31 + 7)
  const pick = (items) => items[Math.floor(random() * items.length)]
  const setup =
    seed % 2 === 0
      ? createRandomSetup(DEFAULT_MAP, seed)
      : createRandomMapSetup(seed)
  const lot = lotOf(setup.map)
  const robots = placeRobots(
    setup.map,
    setup.obstacles,
    2 + Math.floor(random() * 7),
    random
  )
  const lanes = lot.cells.filter(
    (cell) =>
      lot.isDrivable(cell) &&
      !setup.obstacles.some((item) => nodeId(item.cell) === nodeId(cell))
  )
  const entries = setup.map.gates.filter(({ role }) => role === "entry")
  const leavable = [...setup.occupied]
  const tasks = Array.from({ length: 4 + (seed % 7) }, (_, index) => {
    const id = `T${index + 1}`
    const roll = random()
    if (roll < 0.5) {
      return parkTask(id, {
        gateId: pick(entries).id,
        slotId: random() < 0.3 ? pick(setup.map.slots).id : null,
        priority: pick([1, 2, 3]),
      })
    }
    if (roll < 0.75 && leavable.length > 0) {
      const [slotId] = leavable.splice(
        Math.floor(random() * leavable.length),
        1
      )
      return parkTask(id, { kind: "leave", gateId: null, slotId })
    }
    return { ...moveTask(id, "", pick(lanes)), robotId: null }
  })
  const kinds = [
    "barrier",
    "pedestrian",
    "broken-car",
    "gate-closed",
    "slot-taken",
    "robot-down",
    "narrow-duel",
  ]
  const incidents = Array.from({ length: seed % 6 }, (_, index) => {
    const kind = pick([...kinds])
    return {
      id: `I${index + 1}`,
      kind,
      at: 1 + Math.floor(random() * 40),
      ...(kind === "gate-closed" ? { gateId: pick(setup.map.gates).id } : {}),
      ...(kind === "slot-taken" ? { slotId: pick(setup.map.slots).id } : {}),
      ...(kind === "robot-down" ? { robotId: pick(robots).id } : {}),
      ...(["barrier", "pedestrian", "broken-car"].includes(kind)
        ? { cell: pick(lanes) }
        : {}),
    }
  })
  return { ...setup, robots, tasks, incidents }
}

describe("robot team never shares a cell", () => {
  it.each(Array.from({ length: 60 }, (_, index) => index + 1))(
    "random lot %i",
    (seed) => {
      const state = run(
        createFleet(randomTeam(seed), {
          replanner: REPLANNERS[seed % 3],
          arbitration: ARBITRATIONS[(seed >> 2) % 3],
          settings: DEFAULT_SETTINGS,
        })
      )
      expect(state.isSettled).toBe(true)
      for (const { status, note } of state.tasks) {
        if (status !== "done") expect(note).not.toBe("")
      }
    }
  )
})

describe("conflicts", () => {
  it.each(ARBITRATIONS)(
    "two robots facing each other in a narrow lane both arrive (%s)",
    (arbitration) => {
      const setup = emptySetup({
        robots: [
          { id: "R1", cell: [7, 7], priority: 1 },
          { id: "R2", cell: [12, 7], priority: 1 },
        ],
        incidents: [{ id: "I1", kind: "narrow-duel", at: 1 }],
      })
      const state = run(createFleet(setup, { ...OPTIONS, arbitration }))
      expect(state.tasks.map(({ status }) => status)).toEqual(["done", "done"])
      expect(state.totals.conflicts).toBeGreaterThan(0)
      expect(state.totals.gamePositions > 0).toBe(arbitration !== "priority")
    }
  )

  it("gives a second slot when several robots ask for the same one", () => {
    const setup = emptySetup({
      robots: [
        { id: "R1", cell: [3, 1], priority: 1 },
        { id: "R2", cell: [3, 15], priority: 1 },
        { id: "R3", cell: [9, 15], priority: 1 },
      ],
      tasks: [
        parkTask("T1", { slotId: "P14", priority: 3 }),
        parkTask("T2", { slotId: "P14", gateId: "B" }),
        parkTask("T3", { slotId: "P14", gateId: "B" }),
      ],
    })
    const state = run(createFleet(setup, OPTIONS))
    const slots = state.tasks.map(({ slotId }) => slotId)
    expect(slots[0]).toBe("P14")
    expect(new Set(slots).size).toBe(3)
    expect(state.tasks.every(({ status }) => status === "done")).toBe(true)
    expect(
      state.events.some(({ title }) => title.includes("cùng muốn P14"))
    ).toBe(true)
  })

  it("asks an idle robot to step aside", () => {
    const setup = emptySetup({
      robots: [
        { id: "R1", cell: [6, 2], priority: 1 },
        { id: "R2", cell: [6, 4], priority: 1 },
      ],
      tasks: [moveTask("T1", "R1", [6, 6])],
    })
    const state = run(createFleet(setup, OPTIONS))
    expect(state.tasks[0].status).toBe("done")
    expect(state.robots[1].node).not.toBe("6,4")
  })
})

describe("incidents", () => {
  const lone = (change) =>
    emptySetup({ robots: [{ id: "R1", cell: [3, 1], priority: 1 }], ...change })

  it.each(REPLANNERS)("replans around a barrier with %s", (replanner) => {
    const setup = lone({
      tasks: [moveTask("T1", "R1", [16, 1])],
      incidents: [{ id: "I1", kind: "barrier", at: 4, cell: [9, 1] }],
    })
    const state = run(createFleet(setup, { ...OPTIONS, replanner }))
    expect(state.tasks[0].status).toBe("done")
    expect(state.totals.replans).toBe(1)
  })

  it("moves the waiting car to another gate when its gate closes", () => {
    const setup = lone({
      tasks: [parkTask("T1")],
      incidents: [{ id: "I1", kind: "gate-closed", at: 2, gateId: "A" }],
    })
    const state = run(createFleet(setup, OPTIONS))
    expect(state.tasks[0]).toMatchObject({ status: "done", gateId: "B" })
  })

  it("picks another slot when the target slot is taken", () => {
    const setup = lone({
      tasks: [parkTask("T1", { slotId: "P14" })],
      incidents: [{ id: "I1", kind: "slot-taken", at: 8, slotId: "P14" }],
    })
    const state = run(createFleet(setup, OPTIONS))
    expect(state.tasks[0].status).toBe("done")
    expect(state.tasks[0].slotId).not.toBe("P14")
  })

  it("hands the task to another robot when one breaks down", () => {
    const setup = lone({
      robots: [
        { id: "R1", cell: [3, 1], priority: 1 },
        { id: "R2", cell: [15, 15], priority: 1 },
      ],
      tasks: [parkTask("T1")],
      incidents: [
        { id: "I1", kind: "robot-down", at: 2, robotId: "R1", duration: null },
      ],
    })
    const state = run(createFleet(setup, OPTIONS))
    expect(state.tasks[0]).toMatchObject({ status: "done", robotId: "R2" })
    expect(state.robots[0].status).toBe("error")
  })
})

describe("edge cases", () => {
  const oneRobot = [{ id: "R1", cell: [3, 1], priority: 1 }]

  it("reports a full lot instead of parking on an occupied slot", () => {
    const setup = emptySetup({
      robots: oneRobot,
      occupied: DEFAULT_MAP.slots.map(({ id }) => id),
      tasks: [parkTask("T1")],
    })
    const state = run(createFleet(setup, OPTIONS))
    expect(state.tasks[0].status).toBe("failed")
    expect(state.events.at(-1)?.title).toContain("Hết chỗ")
  })

  it("stops quietly without robots", () => {
    const state = run(
      createFleet(emptySetup({ tasks: [parkTask("T1")] }), OPTIONS)
    )
    expect(state.isSettled).toBe(true)
    expect(state.tasks[0].status).toBe("queued")
  })

  it("waits when every entry gate is closed", () => {
    const setup = emptySetup({
      robots: oneRobot,
      closedGates: ["A", "B"],
      tasks: [parkTask("T1")],
    })
    const state = run(createFleet(setup, OPTIONS))
    expect(state.tasks[0].note).toBe("Chờ cổng vào mở")
  })

  it("reports when a robot has no way to its target", () => {
    const wall = [2, 4].map((x) => [x, 1])
    const setup = emptySetup({
      robots: oneRobot,
      obstacles: [
        ...wall.map((cell) => ({ cell, kind: "barrier" })),
        { cell: [3, 0], kind: "barrier" },
      ],
      tasks: [moveTask("T1", "R1", [16, 1])],
    })
    const state = run(createFleet(setup, OPTIONS))
    expect(state.robots[0].status).toBe("error")
    expect(state.robots[0].node).toBe("3,1")
  })
})

describe("manager commands", () => {
  const started = () => {
    let state = createFleet(
      emptySetup({
        robots: [{ id: "R1", cell: [3, 1], priority: 1 }],
        tasks: [parkTask("T1", { slotId: "P14" })],
      }),
      OPTIONS
    )
    while (!state.robots[0].tail) state = stepFleet(state)
    return state
  }

  it("adds a robot and gives it a task while the team is running", () => {
    const added = addFleetRobot(started(), [15, 15])
    expect(added.refusal).toBeNull()
    const tasked = addFleetTask(added.state, moveTask("T2", "R2", [9, 15]))
    const state = run(tasked.state)
    expect(state.tasks.map(({ status }) => status)).toEqual(["done", "done"])
    expect(state.robots[1].node).toBe("9,15")
  })

  it("refuses to add a robot onto an occupied cell", () => {
    const state = started()
    const [x, y] = state.robots[0].node.split(",").map(Number)
    expect(addFleetRobot(state, [x, y]).refusal).toContain("R1")
  })

  it("refuses to remove a robot that is leading a car", () => {
    expect(removeFleetRobot(started(), "R1").refusal).toContain("V1")
  })

  it("holds a paused robot and lets it finish afterwards", () => {
    let state = setRobotPaused(started(), "R1", true).state
    const { node } = state.robots[0]
    for (let count = 0; count < 5; count++) state = stepFleet(state)
    expect(state.robots[0].node).toBe(node)
    state = run(setRobotPaused(state, "R1", false).state)
    expect(state.tasks[0].status).toBe("done")
  })

  it("leads the car back out when a running task is cancelled", () => {
    const state = run(cancelTask(started(), "T1").state)
    expect(state.tasks[0].status).toBe("cancelled")
    expect(state.vehicles[0].place.kind).toBe("gone")
  })
})
