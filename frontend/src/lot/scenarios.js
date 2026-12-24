import { DEFAULT_MAP } from "@/lot/map-builder"
import { createRandom, shuffle } from "@/lot/random"

import { createDefaultVehicles, createVehicle } from "@/lot/vehicles"

const SLOTS = DEFAULT_MAP.slots

function occupyAtRandom(seed, share, options = {}) {
  const { alwaysFree = [], alwaysTaken = [] } = options
  const others = SLOTS.map(({ id }) => id).filter(
    (id) => !alwaysFree.includes(id) && !alwaysTaken.includes(id)
  )
  const target = Math.round(SLOTS.length * share) - alwaysTaken.length
  return [
    ...alwaysTaken,
    ...shuffle(others, createRandom(seed)).slice(0, Math.max(target, 0)),
  ].sort()
}

const DEMO_SLOTS = ["P37", "P39"]
const SPECIAL_FREE = ["P06", "P08", "P10", "P22", "P24", "P47", "P54"]

export const SCENARIOS = [
  {
    id: "open",
    code: "01",
    name: "Bãi đỗ xe thông thoáng",
    description: "Nhiều chỗ trống, không có vật cản.",
    difficulty: "Dễ",
    entry: "A",
    goalSlot: "P51",
    occupied: occupyAtRandom(11, 0.36, {
      alwaysFree: ["P51", ...DEMO_SLOTS, ...SPECIAL_FREE],
      alwaysTaken: ["P01", "P02", "P03", "P04", "P11", "P12", "P13"],
    }),
    obstacles: [],
  },
  {
    id: "crowded",
    code: "02",
    name: "Bãi đỗ xe đông đúc",
    description: "Nhiều xe đã chiếm chỗ, ít chỗ trống.",
    difficulty: "Trung bình",
    entry: "A",
    goalSlot: "P44",
    occupied: SLOTS.map(({ id }) => id).filter(
      (id) =>
        ![
          ...["P18", "P27", "P34", "P44", "P50", "P52", "P29", "P31"],
          ...DEMO_SLOTS,
          ...SPECIAL_FREE,
        ].includes(id)
    ),
    obstacles: [],
  },
  {
    id: "blocked",
    code: "03",
    name: "Đường đi bị chặn",
    description: "Một số lối đi có vật cản.",
    difficulty: "Trung bình",
    entry: "A",
    goalSlot: "P35",
    occupied: occupyAtRandom(23, 0.55, {
      alwaysFree: ["P35", ...DEMO_SLOTS, ...SPECIAL_FREE],
    }),
    obstacles: [
      { cell: [9, 1], kind: "barrier" },
      { cell: [9, 0], kind: "barrier" },
      { cell: [6, 4], kind: "broken-car" },
      { cell: [16, 8], kind: "pedestrian" },
      { cell: [3, 15], kind: "barrier" },
    ],
  },
  {
    id: "many-routes",
    code: "04",
    name: "Nhiều tuyến đường",
    description: "Có nhiều đường đến cùng một vị trí.",
    difficulty: "Khó",
    entry: "B",
    goalSlot: "P42",
    occupied: occupyAtRandom(31, 0.5, {
      alwaysFree: ["P42", ...DEMO_SLOTS, ...SPECIAL_FREE],
    }),
    obstacles: [],
  },
  {
    id: "no-path",
    code: "05",
    name: "Không thể tìm thấy đường",
    description: "Vị trí đỗ bị cô lập.",
    difficulty: "Khó",
    entry: "A",
    goalSlot: "P51",
    occupied: occupyAtRandom(47, 0.58, {
      alwaysFree: ["P51", ...DEMO_SLOTS, ...SPECIAL_FREE],
    }),
    obstacles: [
      { cell: [18, 8], kind: "barrier" },
      { cell: [19, 9], kind: "barrier" },
      { cell: [18, 10], kind: "barrier" },
    ],
  },
  {
    id: "best-slot",
    code: "06",
    name: "Tìm chỗ đỗ tối ưu",
    description: "Nhiều chỗ trống, chọn vị trí phù hợp nhất.",
    difficulty: "Khó",
    entry: "B",
    goalSlot: null,
    occupied: occupyAtRandom(59, 0.52, {
      alwaysFree: ["P19", "P29", "P26", ...DEMO_SLOTS, ...SPECIAL_FREE],
      alwaysTaken: ["P05", "P16", "P17", "P18", "P20", "P30"],
    }),
    obstacles: [],
  },
]

export function findScenario(scenarioId) {
  const found = SCENARIOS.find(({ id }) => id === scenarioId)
  if (!found) throw new Error(`Không có kịch bản ${scenarioId}`)
  return found
}

export function defaultGoal(scenario, functionId) {
  const isScanningOpenLot =
    functionId === "scan" &&
    (scenario.id === "open" || scenario.id === "crowded")
  if (!scenario.goalSlot || isScanningOpenLot) return { kind: "nearest-slot" }
  return { kind: "slot", slotId: scenario.goalSlot }
}

export const DEFAULT_ROBOTS = [
  { id: "R1", cell: [7, 7], priority: 2 },
  { id: "R2", cell: [6, 12], priority: 1 },
  { id: "R3", cell: [13, 3], priority: 3 },
]

function createSampleTasks(scenario) {
  const parkedSlots = DEFAULT_MAP.slots.filter(
    ({ id, kind }) => kind === "standard" && scenario.occupied.includes(id)
  )
  const leaving = parkedSlots[Math.floor(parkedSlots.length / 2)]
  return [
    {
      id: "T1",
      kind: "park",
      priority: 2,
      robotId: null,
      gateId: "A",
      slotId: null,
      target: null,
      vehicle: createVehicle("V1"),
    },
    {
      id: "T2",
      kind: "park",
      priority: 1,
      robotId: null,
      gateId: "B",
      slotId: null,
      target: null,
      vehicle: createVehicle("V2", { type: "taxi" }),
    },
    {
      id: "T3",
      kind: "leave",
      priority: 1,
      robotId: null,
      gateId: null,
      slotId: leaving.id,
      target: null,
      vehicle: createVehicle("V3", { type: "hatchback" }),
    },
  ]
}

export function createSetup(scenario, functionId) {
  return {
    map: DEFAULT_MAP,
    occupied: scenario.occupied,
    reserved: [],
    obstacles: scenario.obstacles,
    closedGates: [],
    start: { kind: "gate", gateId: scenario.entry },
    goal: defaultGoal(scenario, functionId),
    vehicleCount: 6,
    vehicles: createDefaultVehicles(scenario.entry === "B" ? "C" : "D"),
    rivalTiming: "same",
    incidents: [],
    robots: DEFAULT_ROBOTS,
    tasks: createSampleTasks(scenario),
  }
}
