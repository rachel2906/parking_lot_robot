import {
  accessOf,
  backOf,
  describePosition,
  isLaneSymbol,
  isSameCell,
  lotOf,
  nodeId,
} from "@/lot/layout"
import { createSlot, slotCode } from "@/lot/map-builder"

export const MAX_ROBOTS = 8

const LANE_SYMBOL = {
  both: ".",
  narrow: "=",
  N: "^",
  E: ">",
  S: "v",
  W: "<",
}

const WALL = "W"
const GRASS = "#"
const CODE_PATTERN = /^[A-Za-z0-9-]{1,5}$/

function accept(setup) {
  return { setup, refusal: null }
}

function refuse(refusal) {
  return { setup: null, refusal }
}

function writeSymbols(map, changes) {
  const grid = map.rows.map((row) => Array.from(row))
  for (const [[x, y], symbol] of changes) grid[y][x] = symbol
  return grid.map((row) => row.join(""))
}

function nextCode(prefix, used) {
  let number = 1
  while (used.includes(`${prefix}${number}`)) number += 1
  return `${prefix}${number}`
}

function nextSlotCode(map) {
  const used = new Set(map.slots.map(({ id }) => id))
  let number = 1
  while (used.has(slotCode(number))) number += 1
  return slotCode(number)
}

function nextGateCode(map) {
  const used = new Set(map.gates.map(({ id }) => id))
  const letters = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ")
  return letters.find((letter) => !used.has(letter)) ?? null
}

export function withMap(setup, map) {
  const lot = lotOf(map)
  const gateIds = new Set(map.gates.map(({ id }) => id))
  const isUsable = (cell) => lot.isDrivable(cell)
  const { start, goal } = setup
  const entry = map.gates.find(({ role }) => role === "entry")
  const isStartValid =
    start.kind === "gate"
      ? gateIds.has(start.gateId)
      : start.kind === "slot"
        ? lot.hasSlot(start.slotId)
        : isUsable(start.cell)
  const isGoalValid =
    goal.kind === "slot"
      ? lot.hasSlot(goal.slotId)
      : goal.kind !== "gate" || gateIds.has(goal.gateId)
  return {
    ...setup,
    map,
    occupied: setup.occupied.filter(lot.hasSlot),
    reserved: setup.reserved.filter(lot.hasSlot),
    obstacles: setup.obstacles.filter(({ cell }) => isUsable(cell)),
    robots: setup.robots.filter(({ cell }) => isUsable(cell)),
    closedGates: setup.closedGates.filter((id) => gateIds.has(id)),
    start: isStartValid || !entry ? start : { kind: "gate", gateId: entry.id },
    goal: isGoalValid ? goal : { kind: "nearest-slot" },
    incidents: setup.incidents.filter(
      ({ cell, gateId, slotId }) =>
        (!cell || isUsable(cell)) &&
        (!gateId || gateIds.has(gateId)) &&
        (!slotId || lot.hasSlot(slotId))
    ),
    tasks: setup.tasks
      .filter(
        ({ kind, slotId, gateId, target }) =>
          (kind !== "leave" || (slotId && lot.hasSlot(slotId))) &&
          (kind !== "park" || (gateId && gateIds.has(gateId))) &&
          (!target || isUsable(target))
      )
      .map((task) => ({
        ...task,
        slotId: task.slotId && lot.hasSlot(task.slotId) ? task.slotId : null,
        gateId: task.gateId && gateIds.has(task.gateId) ? task.gateId : null,
      })),
  }
}

function removeSlotAt(map, cell) {
  const slot = lotOf(map).slotCovering(cell)
  if (!slot) return map
  return {
    ...map,
    slots: map.slots.filter(({ id }) => id !== slot.id),
    rows: writeSymbols(map, [
      [slot.mouth, GRASS],
      [backOf(slot), GRASS],
    ]),
  }
}

export function robotAt(setup, cell) {
  return setup.robots.find((robot) => isSameCell(robot.cell, cell)) ?? null
}

export function hasObstacle(setup, cell) {
  return setup.obstacles.some((item) => isSameCell(item.cell, cell))
}

export function paintLane(setup, cell, style) {
  const symbol = LANE_SYMBOL[style]
  if (lotOf(setup.map).symbolAt(cell) === symbol) return accept(setup)
  const map = removeSlotAt(setup.map, cell)
  return accept(
    withMap(setup, { ...map, rows: writeSymbols(map, [[cell, symbol]]) })
  )
}

export function paintWall(setup, cell) {
  const robot = robotAt(setup, cell)
  if (robot)
    return refuse(`${robot.id} đang đứng ở ô này, hãy dời robot trước.`)
  if (lotOf(setup.map).symbolAt(cell) === WALL) return accept(setup)
  const map = removeSlotAt(setup.map, cell)
  return accept(
    withMap(setup, {
      ...map,
      gates: map.gates.filter((gate) => !isSameCell(gate.cell, cell)),
      rows: writeSymbols(map, [[cell, WALL]]),
    })
  )
}

function findSlotPlacement(map, cell) {
  const lot = lotOf(map)
  const candidates = ["W", "E"].flatMap((opensTo) => {
    const draft = createSlot("draft", cell, opensTo, "standard")
    const back = backOf(draft)
    const isPlaceable =
      lot.isDrivable(accessOf(cell, opensTo)) &&
      lot.symbolAt(back) !== undefined &&
      !lot.slotCovering(back) &&
      !lot.gateAt(nodeId(back))
    return isPlaceable ? [{ opensTo, back }] : []
  })
  return (
    candidates.find(({ back }) => !lot.isDrivable(back)) ??
    candidates[0] ??
    null
  )
}

export function placeSlot(setup, cell, isTaken) {
  const { map, occupied, reserved, start, goal } = setup
  const lot = lotOf(map)
  const known = lot.slotCovering(cell)
  if (known) {
    const { id } = known
    const isOccupied = occupied.includes(id)
    const willBeTaken = isTaken && !isOccupied
    if (willBeTaken && goal.kind === "slot" && goal.slotId === id) {
      return refuse(`${id} đang là điểm đích. Đổi điểm đích trước khi đặt xe.`)
    }
    if (!willBeTaken && start.kind === "slot" && start.slotId === id) {
      return refuse(`Xe ở ${id} đang là điểm bắt đầu, không bỏ ra được.`)
    }
    return accept({
      ...setup,
      occupied: willBeTaken
        ? [...occupied, id].sort()
        : occupied.filter((slotId) => slotId !== id),
      reserved: reserved.filter((slotId) => slotId !== id),
    })
  }
  if (lot.gateAt(nodeId(cell))) {
    return refuse("Ô này là cổng, không đặt ô đỗ được.")
  }
  if (robotAt(setup, cell) || hasObstacle(setup, cell)) {
    return refuse("Ô này đang có robot hoặc vật cản.")
  }
  const placement = findSlotPlacement(map, cell)
  if (!placement) {
    return refuse(
      "Ô đỗ dài 2 ô ngang và cần một lối đi ở ngay bên trái hoặc bên phải."
    )
  }
  const id = nextSlotCode(map)
  const slot = createSlot(id, cell, placement.opensTo, "standard")
  const changed = withMap(setup, {
    ...map,
    slots: [...map.slots, slot],
    rows: writeSymbols(map, [
      [cell, "P"],
      [placement.back, "x"],
    ]),
  })
  return accept(
    isTaken
      ? { ...changed, occupied: [...changed.occupied, id].sort() }
      : changed
  )
}

export function toggleObstacle(setup, cell, kind) {
  if (hasObstacle(setup, cell)) {
    const others = setup.obstacles.filter(
      (item) => !isSameCell(item.cell, cell)
    )
    const current = setup.obstacles.find((item) => isSameCell(item.cell, cell))
    return accept({
      ...setup,
      obstacles: current?.kind === kind ? others : [...others, { cell, kind }],
    })
  }
  if (!lotOf(setup.map).isDrivable(cell)) {
    return refuse("Rào chắn, người và xe hỏng chỉ đặt được trên đường đi.")
  }
  const robot = robotAt(setup, cell)
  if (robot) return refuse(`${robot.id} đang đứng ở ô này.`)
  return accept({ ...setup, obstacles: [...setup.obstacles, { cell, kind }] })
}

export function toggleGate(setup, cell, role) {
  const { map } = setup
  const lot = lotOf(map)
  const known = lot.gateAt(nodeId(cell))
  if (known) {
    const gates =
      known.role === role
        ? map.gates.filter(({ id }) => id !== known.id)
        : map.gates.map((gate) => (gate === known ? { ...gate, role } : gate))
    return accept(withMap(setup, { ...map, gates }))
  }
  const isOnEdge = cell[0] === 0 || cell[0] === map.width - 1
  if (!isOnEdge || !lot.isDrivable(cell)) {
    return refuse("Cổng phải nằm trên đường đi ở mép trái hoặc mép phải.")
  }
  const id = nextGateCode(map)
  if (!id) return refuse("Bản đồ đã đủ 26 cổng.")
  return accept(
    withMap(setup, { ...map, gates: [...map.gates, { id, role, cell }] })
  )
}

export function addRobot(setup, cell, change = {}) {
  if (setup.robots.length >= MAX_ROBOTS) {
    return refuse(`Tối đa ${MAX_ROBOTS} robot.`)
  }
  const refusal = findStandRefusal(setup, cell)
  if (refusal) return refuse(refusal)
  const id = nextCode(
    "R",
    setup.robots.map((robot) => robot.id)
  )
  const robot = { id, cell, priority: 1, ...change }
  return accept({ ...setup, robots: [...setup.robots, robot] })
}

export function findStandRefusal(setup, cell) {
  if (!lotOf(setup.map).isDrivable(cell)) {
    return "Robot chỉ đứng được trên đường đi."
  }
  if (hasObstacle(setup, cell)) return "Ô này đang có vật cản."
  const robot = robotAt(setup, cell)
  return robot
    ? `${robot.id} đang ở ${describePosition(cell)}, hai robot không đứng chung một ô.`
    : null
}

export function removeRobot(setup, robotId) {
  return {
    ...setup,
    robots: setup.robots.filter(({ id }) => id !== robotId),
    tasks: setup.tasks.map((task) =>
      task.robotId === robotId ? { ...task, robotId: null } : task
    ),
    incidents: setup.incidents.filter(
      (incident) => incident.robotId !== robotId
    ),
  }
}

export function toggleRobot(setup, cell) {
  const known = robotAt(setup, cell)
  return known ? accept(removeRobot(setup, known.id)) : addRobot(setup, cell)
}

export function moveRobot(setup, robotId, cell) {
  const refusal = findStandRefusal(setup, cell)
  if (refusal) return refuse(refusal)
  return accept({
    ...setup,
    robots: setup.robots.map((robot) =>
      robot.id === robotId ? { ...robot, cell } : robot
    ),
  })
}

export function slotStatus(setup, slotId) {
  if (setup.occupied.includes(slotId)) return "occupied"
  return setup.reserved.includes(slotId) ? "reserved" : "free"
}

export function setSlotStatus(setup, slotId, status) {
  const { goal, start } = setup
  if (status !== "free" && goal.kind === "slot" && goal.slotId === slotId) {
    return refuse(`${slotId} đang là điểm đích. Đổi điểm đích trước.`)
  }
  if (
    status !== "occupied" &&
    start.kind === "slot" &&
    start.slotId === slotId
  ) {
    return refuse(`Xe ở ${slotId} đang là điểm bắt đầu.`)
  }
  const without = (ids) => ids.filter((id) => id !== slotId)
  return accept({
    ...setup,
    occupied:
      status === "occupied"
        ? [...without(setup.occupied), slotId].sort()
        : without(setup.occupied),
    reserved:
      status === "reserved"
        ? [...without(setup.reserved), slotId].sort()
        : without(setup.reserved),
  })
}

export function updateSlot(setup, slotId, change) {
  return {
    ...setup,
    map: {
      ...setup.map,
      slots: setup.map.slots.map((slot) =>
        slot.id === slotId ? { ...slot, ...change } : slot
      ),
    },
  }
}

export function renameSlot(setup, slotId, wantedId) {
  const nextId = wantedId.trim().toUpperCase()
  if (nextId === slotId) return accept(setup)
  if (!CODE_PATTERN.test(nextId)) {
    return refuse("Mã ô gồm 1 đến 5 chữ cái không dấu, chữ số hoặc dấu gạch.")
  }
  if (lotOf(setup.map).hasSlot(nextId)) return refuse(`Đã có ô ${nextId}.`)
  const swap = (id) => (id === slotId ? nextId : id)
  const { start, goal } = setup
  return accept({
    ...setup,
    map: {
      ...setup.map,
      slots: setup.map.slots.map((slot) => ({ ...slot, id: swap(slot.id) })),
    },
    occupied: setup.occupied.map(swap),
    reserved: setup.reserved.map(swap),
    start:
      start.kind === "slot" ? { ...start, slotId: swap(start.slotId) } : start,
    goal: goal.kind === "slot" ? { ...goal, slotId: swap(goal.slotId) } : goal,
    tasks: setup.tasks.map((task) => ({
      ...task,
      slotId: task.slotId && swap(task.slotId),
    })),
    incidents: setup.incidents.map((incident) =>
      incident.slotId
        ? { ...incident, slotId: swap(incident.slotId) }
        : incident
    ),
  })
}

export function removeSlot(setup, slotId) {
  const slot = lotOf(setup.map).findSlot(slotId)
  return withMap(setup, removeSlotAt(setup.map, slot.mouth))
}

export function clearObjects(setup) {
  return {
    ...setup,
    occupied: setup.start.kind === "slot" ? [setup.start.slotId] : [],
    reserved: [],
    obstacles: [],
    robots: [],
    tasks: [],
    incidents: [],
    closedGates: [],
  }
}

export function isValidMap(map) {
  if (!Array.isArray(map.rows) || map.rows.length !== map.height) return false
  if (map.rows.some((row) => row.length !== map.width)) return false
  const symbolAt = ([x, y]) => map.rows[y]?.[x]
  const ids = new Set(map.slots.map(({ id }) => id))
  return (
    ids.size === map.slots.length &&
    map.slots.every(
      (slot) => symbolAt(slot.mouth) === "P" && symbolAt(backOf(slot)) === "x"
    ) &&
    map.gates.every(
      ({ cell }) =>
        isLaneSymbol(symbolAt(cell)) &&
        (cell[0] === 0 || cell[0] === map.width - 1)
    )
  )
}
