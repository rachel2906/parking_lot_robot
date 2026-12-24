import { buildFleetDrive, queuedCars } from "@/simulation/fleet-frames"
import { EMPTY_FRAME, formatNumber } from "@/simulation/frame"

const EVENT_BUDGET_MS = 9000

const EVENT_TEXT = {
  assign: ({ vehicle, slot }) => `Gán ${vehicle} vào ${slot}`,
  reject: ({ vehicle, slot }) => `${slot} không hợp với ${vehicle}, thử ô khác`,
  prune: ({ vehicle, slot }) => `Loại ${slot} khỏi lựa chọn của ${vehicle}`,
  backtrack: ({ vehicle, slot }) => `Quay lui, bỏ ${vehicle} khỏi ${slot}`,
}

export function buildConstraintOutcome(
  problem,
  context,
  { events, assignment, computeMs }
) {
  const { visitors } = context
  const cars = queuedCars(context)
  const accents = new Map(visitors.map(({ id, accent }) => [id, accent]))
  const current = {}
  const removed = new Map()
  const counts = { assign: 0, reject: 0, prune: 0, backtrack: 0 }
  const eventMs = Math.min(650, EVENT_BUDGET_MS / Math.max(events.length, 1))

  const rowsFor = (activeVehicle) =>
    visitors.map((visitor) => ({
      vehicleId: visitor.id,
      look: visitor.look,
      requirement: visitor.requirement,
      slotId: current[visitor.id] ?? null,
      isActive: visitor.id === activeVehicle,
    }))

  const statsNow = () => [
    {
      label: "Lần thử",
      value: formatNumber(counts.assign + counts.reject),
      term: "attempt",
    },
    {
      label: "Quay lui",
      value: formatNumber(counts.backtrack),
      term: "backtrack",
    },
    {
      label: "Ô bị loại sớm",
      value: formatNumber(counts.prune),
      term: "prune",
    },
    {
      label: "Đã xếp",
      value: `${Object.keys(current).length}/${visitors.length}`,
    },
  ]

  const assignedMarks = () =>
    Object.entries(current).map(([vehicle, slotId]) => ({
      slotId,
      tone: "assigned",
      label: vehicle,
      accent: accents.get(vehicle),
    }))

  const frames = [
    {
      ...EMPTY_FRAME,
      narration: `${visitors.length} xe chờ xếp chỗ, mỗi xe có yêu cầu riêng`,
      cars,
      stats: statsNow(),
      vehicles: rowsFor(null),
    },
  ]

  for (const event of events) {
    counts[event.kind] += 1
    if (event.kind === "assign") current[event.vehicle] = event.slot
    if (event.kind === "backtrack") {
      delete current[event.vehicle]
      removed.clear()
    }
    if (event.kind === "prune") {
      const slots = removed.get(event.vehicle) ?? new Set()
      removed.set(event.vehicle, slots.add(event.slot))
    }
    const candidates = problem.domains[event.vehicle].filter(
      (slotId) =>
        !Object.values(current).includes(slotId) &&
        !removed.get(event.vehicle)?.has(slotId) &&
        slotId !== event.slot
    )
    const marks = [
      ...candidates.map((slotId) => ({
        slotId,
        tone: "candidate",
        accent: accents.get(event.vehicle),
      })),
      ...assignedMarks(),
    ]
    if (event.kind !== "assign") {
      const isTaken = Object.values(current).includes(event.slot)
      if (!isTaken) {
        marks.push({
          slotId: event.slot,
          tone: event.kind === "backtrack" ? "backtrack" : "rejected",
          label: event.vehicle,
        })
      }
    }
    frames.push({
      ...EMPTY_FRAME,
      durationMs: event.kind === "prune" ? eventMs * 0.6 : eventMs,
      narration: EVENT_TEXT[event.kind](event),
      cars,
      marks,
      stats: statsNow(),
      vehicles: rowsFor(event.vehicle),
    })
  }

  const metrics = {
    explored: counts.assign + counts.reject,
    expanded: counts.assign,
    length: assignment
      ? Object.entries(assignment).reduce(
          (total, [vehicle, slotId]) =>
            total + context.distance[vehicle][slotId],
          0
        )
      : null,
    cost: counts.backtrack,
  }

  if (!assignment) {
    const starved = visitors.find(({ id }) => problem.domains[id].length === 0)
    frames.push({
      ...EMPTY_FRAME,
      durationMs: 500,
      narration: "Đã thử hết các cách xếp mà không cách nào hợp lệ",
      cars,
      stats: statsNow(),
      vehicles: rowsFor(starved?.id ?? null),
    })
    return {
      isSuccess: false,
      headline: "Không có cách xếp nào thỏa mãn mọi xe",
      advice: starved
        ? `${starved.id} không có ô nào phù hợp: ${context.shortages[starved.id]}.`
        : "Bỏ bớt xe đang đỗ ở ô lớn, ô sạc hoặc ô ưu tiên, hoặc giảm số xe vào.",
      metrics,
      computeMs,
      costHistory: null,
      path: [],
      frames,
    }
  }

  frames.push(
    ...buildFleetDrive(context, assignment, {
      stats: statsNow(),
      vehicles: rowsFor(null),
      costUpTo: null,
      aisleLoad: null,
    })
  )
  return {
    isSuccess: true,
    headline: `Đã xếp đúng chỗ cho ${visitors.length} xe`,
    advice: null,
    metrics,
    computeMs,
    costHistory: null,
    path: [],
    frames,
  }
}
