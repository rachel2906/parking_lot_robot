import { buildGraph } from "@/lot/graph"
import { cellOf, lotOf, nodeId, SIZE_RANK } from "@/lot/layout"
import { freeSlots, obstacleNodes, openGates, resolveStart } from "@/lot/setup"
import { findSlotMismatch, MISMATCH_LABELS } from "@/lot/vehicle-rules"
import { createVisitors, toVisitors } from "@/simulation/fleet"

import { searchPath } from "@/solver/demo/path-search"
import { findCheapestPath, measureCosts } from "@/solver/demo/shortest-path"

export const MAX_EXIT_DISTANCE = 6
const SEARCH_SEED = 7

export class SetupIssue extends Error {
  advice

  constructor(message, advice) {
    super(message)
    this.name = "SetupIssue"
    this.advice = advice
  }
}

function requireStart(setup) {
  const start = resolveStart(setup)
  if (!start) {
    const hasEntry = setup.map.gates.some(({ role }) => role === "entry")
    throw new SetupIssue(
      hasEntry ? "Mọi cổng vào đang đóng" : "Bản đồ chưa có cổng vào",
      hasEntry
        ? "Mở lại ít nhất một cổng vào."
        : "Đặt một cổng vào ở mép trái hoặc mép phải của bãi."
    )
  }
  return start
}

function planTrip(setup) {
  const lot = lotOf(setup.map)
  const start = requireStart(setup)
  const blocked = obstacleNodes(setup)
  const { goal } = setup
  const base = { lot, start: start.node, startSlotId: start.slotId, blocked }

  if (blocked.has(start.node)) {
    throw new SetupIssue(
      "Điểm bắt đầu đang có vật cản",
      "Xóa vật cản hoặc chọn điểm bắt đầu khác."
    )
  }
  if (!start.slotId && !lot.isDrivable(cellOf(start.node))) {
    throw new SetupIssue(
      "Điểm bắt đầu không còn là đường đi",
      "Chọn lại điểm bắt đầu."
    )
  }

  if (goal.kind === "nearest-exit" || goal.kind === "gate") {
    const exits = openGates(setup, "exit").filter(
      (gate) => goal.kind === "nearest-exit" || gate.id === goal.gateId
    )
    if (exits.length === 0) {
      throw new SetupIssue(
        "Cổng ra đã chọn đang đóng hoặc không còn trên bản đồ",
        "Mở lại cổng đó hoặc chọn cổng ra gần nhất."
      )
    }
    return { ...base, goals: exits.map((g) => nodeId(g.cell)), slotGoals: [] }
  }

  if (goal.kind === "slot" && !lot.hasSlot(goal.slotId)) {
    throw new SetupIssue(
      `Ô ${goal.slotId} không còn trên bản đồ`,
      "Chọn điểm đích khác."
    )
  }
  const slotGoals =
    goal.kind === "slot"
      ? [lot.findSlot(goal.slotId)]
      : freeSlots(setup).filter((slot) => slot.kind === "standard")
  if (goal.kind === "slot" && setup.occupied.includes(goal.slotId)) {
    throw new SetupIssue(
      `Ô ${goal.slotId} đang có xe`,
      "Chọn điểm đích là một ô còn trống."
    )
  }
  if (slotGoals.length === 0) {
    throw new SetupIssue(
      "Bãi hết chỗ, không còn ô thường nào trống",
      "Dùng công cụ Ô trống để bỏ một xe đang đỗ ra."
    )
  }
  return { ...base, goals: slotGoals.map((s) => nodeId(s.mouth)), slotGoals }
}

function graphForTrip(trip, blocked, { narrowCost }) {
  return buildGraph(trip.lot, {
    blocked,
    narrowCost,
    enterableSlots: trip.slotGoals,
    exitedSlot: trip.startSlotId ? trip.lot.findSlot(trip.startSlotId) : null,
  })
}

function planPath(setup, settings) {
  const trip = planTrip(setup)
  return {
    kind: "path",
    lot: trip.lot,
    problem: {
      kind: "path",
      graph: graphForTrip(trip, trip.blocked, settings),
      start: trip.start,
      goals: trip.goals,
      heuristic: settings.heuristic,
      heuristicWeight: settings.heuristicWeight,
    },
  }
}

function incidentObstacles(setup) {
  return setup.incidents.flatMap(({ cell, at }) =>
    cell ? [{ node: nodeId(cell), at }] : []
  )
}

function planOnline(setup, settings) {
  const trip = planTrip(setup)
  const nearest = findCheapestPath(
    graphForTrip(trip, new Set(), settings),
    trip.start,
    trip.goals
  )
  const goal = nearest.path.at(-1)
  if (!goal) {
    throw new SetupIssue(
      "Không có lối nào tới đích trên bản đồ",
      "Chọn đích khác hoặc nối lại đường đi."
    )
  }
  const slotGoals = trip.slotGoals.filter((slot) => nodeId(slot.mouth) === goal)
  const later = incidentObstacles(setup).filter(
    ({ node }) => !trip.blocked.has(node)
  )
  const appearsAt = {}
  for (const { node, at } of later) {
    appearsAt[node] = Math.min(appearsAt[node] ?? Infinity, at)
  }
  return {
    kind: "online",
    context: { lot: trip.lot, setup, settings },
    problem: {
      kind: "online",
      graph: graphForTrip({ ...trip, slotGoals }, new Set(), settings),
      start: trip.start,
      goal,
      hiddenObstacles: [...trip.blocked, ...Object.keys(appearsAt)],
      appearsAt,
      sensorRadius: settings.sensorRadius,
      heuristic: settings.heuristic,
    },
  }
}

export function isGoalLost({ lot }, goal, incident) {
  if (incident.kind === "slot-taken") {
    return lot.slotAtMouth(goal)?.id === incident.slotId
  }
  if (incident.kind === "gate-closed") {
    return lot.gateAt(goal)?.id === incident.gateId
  }
  return false
}

export function retargetOnline(
  { lot, setup, settings },
  previous,
  { node, seen, elapsed, now }
) {
  const past = setup.incidents.filter(({ at }) => at <= now)
  const taken = new Set([
    ...setup.occupied,
    ...setup.reserved,
    ...past.flatMap(({ slotId }) => slotId ?? []),
  ])
  const closed = new Set([
    ...setup.closedGates,
    ...past.flatMap(({ gateId }) => gateId ?? []),
  ])
  const lostSlot = lot.slotAtMouth(previous.goal)
  const slots = lostSlot
    ? lot.slots.filter(
        ({ id, kind }) => !taken.has(id) && kind === lostSlot.kind
      )
    : []
  const goals = lostSlot
    ? slots.map(({ mouth }) => nodeId(mouth))
    : lot.gates
        .filter(({ id, role }) => role === "exit" && !closed.has(id))
        .map(({ cell }) => nodeId(cell))
  const startSlot = lot.slotAtMouth(node)
  const graphWith = (enterableSlots) =>
    buildGraph(lot, {
      blocked: new Set(seen),
      narrowCost: settings.narrowCost,
      enterableSlots,
      exitedSlot: startSlot,
    })
  const goal = findCheapestPath(graphWith(slots), node, goals).path.at(-1)
  if (!goal) return null
  return {
    ...previous,
    graph: graphWith(slots.filter(({ mouth }) => nodeId(mouth) === goal)),
    start: node,
    goal,
    hiddenObstacles: previous.hiddenObstacles.filter(
      (obstacle) => !seen.includes(obstacle)
    ),
    appearsAt: Object.fromEntries(
      Object.entries(previous.appearsAt).map(([obstacle, at]) => [
        obstacle,
        Math.max(at - elapsed, 0),
      ])
    ),
  }
}

function assignGates(setup, visitors) {
  const entries = openGates(setup, "entry")
  if (entries.length === 0) requireStart(setup)
  const preferred =
    setup.start.kind === "gate" ? setup.start.gateId : entries[0].id
  const ordered = [...entries].sort(
    (a, b) => Number(b.id === preferred) - Number(a.id === preferred)
  )
  return Object.fromEntries(
    visitors.map((visitor, index) => [
      visitor.id,
      nodeId(ordered[index % ordered.length].cell),
    ])
  )
}

function measureDistances(graph, gate, slots) {
  const costs = measureCosts(graph, gate)
  return Object.fromEntries(
    slots.flatMap((slot) => {
      const cost = costs.get(nodeId(slot.mouth))
      return cost === undefined ? [] : [[slot.id, cost]]
    })
  )
}

function prepareFleet(setup, visitors, { narrowCost }) {
  const lot = lotOf(setup.map)
  const gateByVehicle = assignGates(setup, visitors)
  const free = freeSlots(setup)
  const graph = buildGraph(lot, {
    blocked: obstacleNodes(setup),
    narrowCost,
    enterableSlots: free,
  })
  const distanceByGate = Object.fromEntries(
    [...new Set(Object.values(gateByVehicle))].map((gate) => [
      gate,
      measureDistances(graph, gate, free),
    ])
  )
  const distance = Object.fromEntries(
    visitors.map(({ id }) => [id, distanceByGate[gateByVehicle[id]]])
  )
  const reachable = free.filter((slot) =>
    visitors.every(({ id }) => distance[id][slot.id] !== undefined)
  )
  return { lot, visitors, gateByVehicle, graph, distance, reachable }
}

function planAssignment(setup, settings) {
  const fleet = prepareFleet(
    setup,
    createVisitors(setup.vehicleCount),
    settings
  )
  const slots = fleet.reachable.filter((slot) => slot.kind === "standard")
  if (slots.length <= setup.vehicleCount) {
    throw new SetupIssue(
      `Chỉ còn ${slots.length} ô thường tới được, không đủ để sắp xếp ${setup.vehicleCount} xe`,
      "Giảm số xe vào hoặc bỏ bớt xe đang đỗ."
    )
  }
  const aisleBySlot = slots.map((slot) => [slot.id, fleet.lot.aisleOf(slot)])
  return {
    kind: "assignment",
    context: {
      ...fleet,
      aisles: Object.fromEntries(
        aisleBySlot.map(([, aisle]) => [aisle.id, aisle])
      ),
    },
    problem: {
      kind: "assignment",
      vehicles: fleet.visitors.map(({ id }) => id),
      slots: slots.map(({ id }) => id),
      distance: fleet.distance,
      aisle: Object.fromEntries(
        aisleBySlot.map(([slotId, aisle]) => [slotId, aisle.id])
      ),
      jamPenalty: settings.jamPenalty,
      seed: SEARCH_SEED,
      startTemperature: settings.startTemperature,
      cooling: settings.cooling,
      iterations: settings.iterations,
    },
  }
}

function areSideBySide(a, b) {
  return a.mouth[0] === b.mouth[0] && Math.abs(a.mouth[1] - b.mouth[1]) === 1
}

function measureExitCosts(lot, narrowCost) {
  const empty = new Set()
  return (slot, gate) =>
    findCheapestPath(
      buildGraph(lot, { blocked: empty, narrowCost, exitedSlot: slot }),
      nodeId(slot.mouth),
      [nodeId(gate.cell)]
    ).cost
}

function explainShortage(reasons) {
  const counts = new Map()
  for (const reason of reasons) {
    counts.set(reason, (counts.get(reason) ?? 0) + 1)
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([reason, count]) => `${count} ô ${MISMATCH_LABELS[reason]}`)
    .join(", ")
}

function planConstraint(setup, settings) {
  if (setup.vehicles.length === 0) {
    throw new SetupIssue(
      "Chưa có xe nào cần xếp chỗ",
      "Thêm ít nhất một xe ở cột bên trái."
    )
  }
  const fleet = prepareFleet(setup, toVisitors(setup.vehicles), settings)
  const { lot, distance } = fleet
  const exitCost = measureExitCosts(lot, settings.narrowCost)
  const unavailable = new Set([...setup.occupied, ...setup.reserved])
  const reachable = new Set(fleet.reachable.map(({ id }) => id))

  function findReason(vehicle, slot) {
    const mismatch = findSlotMismatch(vehicle, slot)
    if (mismatch) return mismatch
    if (unavailable.has(slot.id)) return "unavailable"
    if (!reachable.has(slot.id)) return "unreachable"
    const exitGate = lot.gates.find(({ id }) => id === vehicle.exitGateId)
    if (!exitGate) return null
    const cost = exitCost(slot, exitGate)
    return cost !== null && cost <= MAX_EXIT_DISTANCE ? null : "far-from-exit"
  }

  const domains = {}
  const shortages = {}
  for (const vehicle of setup.vehicles) {
    const reasons = []
    const fitting = lot.slots.filter((slot) => {
      const reason = findReason(vehicle, slot)
      if (reason) reasons.push(reason)
      return !reason
    })
    const spare = (slot) => SIZE_RANK[slot.maxSize] - SIZE_RANK[vehicle.size]
    domains[vehicle.id] = fitting
      .sort(
        (a, b) =>
          spare(a) - spare(b) ||
          distance[vehicle.id][a.id] - distance[vehicle.id][b.id]
      )
      .map(({ id }) => id)
    if (fitting.length === 0) shortages[vehicle.id] = explainShortage(reasons)
  }

  const trucks = setup.vehicles.filter(({ size }) => size === "large")
  const conflicts = trucks.flatMap((first, index) =>
    trucks
      .slice(index + 1)
      .flatMap((second) =>
        domains[first.id].flatMap((slotA) =>
          domains[second.id]
            .filter((slotB) =>
              areSideBySide(lot.findSlot(slotA), lot.findSlot(slotB))
            )
            .map((slotB) => [first.id, slotA, second.id, slotB])
        )
      )
  )
  return {
    kind: "constraint",
    context: { ...fleet, shortages },
    problem: {
      kind: "constraint",
      variables: setup.vehicles.map(({ id }) => id),
      domains,
      conflicts,
    },
  }
}

export function findDuelSlots(lot) {
  const byAisle = new Map()
  for (const slot of lot.slots) {
    if (!lot.isNarrow(slot.access)) continue
    const { id } = lot.aisleOf(slot)
    byAisle.set(id, [...(byAisle.get(id) ?? []), slot])
  }
  const slots = [...byAisle.values()].find(({ length }) => length >= 2)
  if (!slots) return null
  const ordered = [...slots].sort((a, b) => a.mouth[1] - b.mouth[1])
  const margin = ordered.length >= 4 ? 1 : 0
  return {
    upper: ordered[margin],
    lower: ordered[ordered.length - 1 - margin],
  }
}

function planGame(setup, settings) {
  const lot = lotOf(setup.map)
  const entries = openGates(setup, "entry")
  if (entries.length < 2) {
    throw new SetupIssue(
      "Hai robot cần vào từ hai cổng khác nhau",
      "Mở ít nhất hai cổng vào."
    )
  }
  const duel = findDuelSlots(lot)
  if (!duel) {
    throw new SetupIssue(
      "Bản đồ không có lối hẹp dọc nào có từ hai ô đỗ",
      "Vẽ một lối hẹp dọc cạnh dãy ô đỗ hoặc quay về bản đồ mặc định."
    )
  }
  const taken = [duel.upper, duel.lower].find(({ id }) =>
    setup.occupied.includes(id)
  )
  if (taken) {
    throw new SetupIssue(
      `Ô ${taken.id} trong lối hẹp đang có xe`,
      `Hai robot cần ô ${duel.upper.id} và ${duel.lower.id}. Bỏ xe đang đỗ ở đó ra.`
    )
  }
  const wanted = setup.start.kind === "gate" ? setup.start.gateId : null
  const robotGate = entries.find(({ id }) => id === wanted) ?? entries[0]
  const rivalGate = entries.find(({ id }) => id !== robotGate.id)
  const isRobotAbove = robotGate.cell[1] < rivalGate.cell[1]
  const robotSlot = isRobotAbove ? duel.lower : duel.upper
  const rivalSlot = isRobotAbove ? duel.upper : duel.lower
  const graph = buildGraph(lot, {
    blocked: obstacleNodes(setup),
    narrowCost: settings.narrowCost,
    enterableSlots: [duel.upper, duel.lower],
  })
  const routeFrom = (gate, slot) =>
    searchPath("a-star", {
      kind: "path",
      graph,
      start: nodeId(gate.cell),
      goals: [nodeId(slot.mouth)],
      heuristic: "manhattan",
      heuristicWeight: 1,
    }).path
  const robotRoute = routeFrom(robotGate, robotSlot)
  const rivalRoute = routeFrom(rivalGate, rivalSlot)
  if (robotRoute.length === 0 || rivalRoute.length === 0) {
    throw new SetupIssue(
      "Một trong hai robot không tới được lối hẹp",
      `Xóa bớt vật cản trên đường từ cổng ${robotGate.id} và cổng ${rivalGate.id}.`
    )
  }

  const isNarrowNode = (node) => lot.isNarrow(cellOf(node))
  const robotArrival = robotRoute.findIndex(isNarrowNode)
  const rivalArrival = rivalRoute.findIndex(isNarrowNode)
  const offset = { first: -4, same: 0, later: 7 }[setup.rivalTiming]
  const lead = robotArrival - rivalArrival + offset
  const delayStart = (route, delay) => [
    ...Array(Math.max(delay, 0)).fill(route[0]),
    ...route,
  ]

  return {
    kind: "game",
    context: { lot, robotSlotId: robotSlot.id, rivalSlotId: rivalSlot.id },
    problem: {
      kind: "game",
      robotRoute: delayStart(robotRoute, -lead),
      rivalRoute: delayStart(rivalRoute, lead),
      narrow: lot.cells.filter((cell) => lot.isNarrow(cell)).map(nodeId),
      depth: settings.searchDepth,
    },
  }
}

const PLANNERS = {
  scan: planPath,
  guide: planPath,
  arrange: planAssignment,
  allocate: planConstraint,
  adapt: planOnline,
  negotiate: planGame,
}

export function createPlan(functionId, setup, settings) {
  return PLANNERS[functionId](setup, settings)
}
