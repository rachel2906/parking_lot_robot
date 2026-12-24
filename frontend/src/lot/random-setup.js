import { buildGraph, DEFAULT_NARROW_COST } from "@/lot/graph"
import { isSameCell, lotOf, nodeId } from "@/lot/layout"
import { buildLayout, LAYOUT_LIMITS } from "@/lot/map-builder"
import { createRandom, shuffle } from "@/lot/random"
import { obstacleNodes } from "@/lot/setup"
import { createDefaultVehicles, createVehicle } from "@/lot/vehicles"
import { measureCosts } from "@/solver/demo/shortest-path"

const MAX_ATTEMPTS = 40
const OBSTACLE_KINDS = ["barrier", "pedestrian", "broken-car"]

function between(random, low, high) {
  return low + Math.floor(random() * (high - low + 1))
}

export function randomLayoutOptions(seed) {
  const random = createRandom(seed)
  const blocks = between(
    random,
    LAYOUT_LIMITS.blocks.min,
    LAYOUT_LIMITS.blocks.max
  )
  const { min, max } = LAYOUT_LIMITS.rows
  return {
    name: `Bản đồ ngẫu nhiên ${seed % 10000}`,
    blocks,
    upperRows: between(random, min, max),
    lowerRows: between(random, min, max),
    narrowRoadBlock: random() < 0.7 ? between(random, 0, blocks - 1) : null,
    narrowAisle: random() < 0.75 ? between(random, 1, blocks - 1) : null,
  }
}

export function placeRobots(map, obstacles, count, random) {
  const lot = lotOf(map)
  const taken = new Set(obstacles.map(({ cell }) => nodeId(cell)))
  const cells = lot.cells.filter(
    (cell) =>
      lot.isDrivable(cell) &&
      !lot.isNarrow(cell) &&
      !lot.gateAt(nodeId(cell)) &&
      !taken.has(nodeId(cell))
  )
  return shuffle(cells, random)
    .slice(0, count)
    .map((cell, index) => ({
      id: `R${index + 1}`,
      cell,
      priority: ((index + 1) % 3) + 1,
    }))
}

export function createStarterTasks(map, occupied) {
  const entries = map.gates.filter(({ role }) => role === "entry")
  const leaving = map.slots.find(
    ({ id, kind }) => kind === "standard" && occupied.includes(id)
  )
  const base = { robotId: null, target: null }
  const parking = entries.slice(0, 2).map((gate, index) => ({
    ...base,
    id: `T${index + 1}`,
    kind: "park",
    priority: index === 0 ? 2 : 1,
    gateId: gate.id,
    slotId: null,
    vehicle: createVehicle(`V${index + 1}`),
  }))
  if (!leaving) return parking
  const number = parking.length + 1
  return [
    ...parking,
    {
      ...base,
      id: `T${number}`,
      kind: "leave",
      priority: 1,
      gateId: null,
      slotId: leaving.id,
      vehicle: createVehicle(`V${number}`, { type: "hatchback" }),
    },
  ]
}

function drawSetup(map, random) {
  const lot = lotOf(map)
  const share = 0.3 + random() * 0.45
  const occupied = shuffle(
    map.slots.map(({ id }) => id),
    random
  )
    .slice(0, Math.round(map.slots.length * share))
    .sort()
  const gateCells = map.gates.map(({ cell }) => cell)
  const obstacleCells = shuffle(
    lot.cells.filter(
      (cell) =>
        lot.isDrivable(cell) &&
        gateCells.every(
          (gate) =>
            Math.abs(gate[0] - cell[0]) + Math.abs(gate[1] - cell[1]) > 2
        )
    ),
    random
  ).slice(0, between(random, 0, 6))
  const obstacles = obstacleCells.map((cell) => ({
    cell,
    kind: OBSTACLE_KINDS[between(random, 0, OBSTACLE_KINDS.length - 1)],
  }))
  const entries = map.gates.filter(({ role }) => role === "entry")
  const exits = map.gates.filter(({ role }) => role === "exit")
  const free = map.slots.filter(
    ({ id, kind }) => kind === "standard" && !occupied.includes(id)
  )
  const goalSlot = free[between(random, 0, Math.max(free.length - 1, 0))]
  return {
    map,
    occupied,
    reserved: [],
    obstacles,
    closedGates: [],
    start: {
      kind: "gate",
      gateId:
        entries[between(random, 0, Math.max(entries.length - 1, 0))]?.id ?? "A",
    },
    goal: goalSlot
      ? { kind: "slot", slotId: goalSlot.id }
      : { kind: "nearest-slot" },
    vehicleCount: between(random, 3, 7),
    vehicles: createDefaultVehicles(
      exits[0]?.id ?? null,
      between(random, 4, 7)
    ),
    rivalTiming: "same",
    incidents: [],
    robots: placeRobots(map, obstacles, between(random, 2, 5), random),
    tasks: createStarterTasks(map, occupied),
  }
}

export function isEverythingConnected(setup) {
  const lot = lotOf(setup.map)
  const graph = buildGraph(lot, {
    blocked: obstacleNodes(setup),
    narrowCost: DEFAULT_NARROW_COST,
  })
  const accessible = (from) => measureCosts(graph, nodeId(from))
  const entries = setup.map.gates.filter(({ role }) => role === "entry")
  const exits = setup.map.gates.filter(({ role }) => role === "exit")
  const { goal } = setup
  const targets = [
    ...exits.map(({ cell }) => cell),
    ...(goal.kind === "slot" ? [lot.findSlot(goal.slotId).access] : []),
  ]
  const robotsCanMove = setup.robots.every(({ cell }) => {
    const reach = accessible(cell)
    return setup.map.gates.every((gate) => reach.has(nodeId(gate.cell)))
  })
  return (
    robotsCanMove &&
    entries.length > 0 &&
    entries.every(({ cell }) => {
      const reach = accessible(cell)
      return targets.every((target) => reach.has(nodeId(target)))
    })
  )
}

export function createRandomSetup(map, seed) {
  const random = createRandom(seed)
  let setup = drawSetup(map, random)
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (isEverythingConnected(setup)) return setup
    setup = drawSetup(map, random)
  }
  return { ...setup, obstacles: [] }
}

export function createRandomMapSetup(seed) {
  return createRandomSetup(buildLayout(randomLayoutOptions(seed)), seed)
}

export function findOpenLane(setup) {
  const lot = lotOf(setup.map)
  const isBusy = (cell) =>
    setup.robots.some((robot) => isSameCell(robot.cell, cell)) ||
    setup.obstacles.some((obstacle) => isSameCell(obstacle.cell, cell))
  const cells = lot.cells.filter(
    (cell) =>
      lot.isDrivable(cell) &&
      !lot.isNarrow(cell) &&
      !lot.gateAt(nodeId(cell)) &&
      !isBusy(cell)
  )
  const centerX = lot.width / 2
  const centerY = lot.height / 2
  return (
    [...cells].sort(
      (a, b) =>
        Math.hypot(a[0] - centerX, a[1] - centerY) -
        Math.hypot(b[0] - centerX, b[1] - centerY)
    )[0] ?? null
  )
}
