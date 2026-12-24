import {
  buildFleetDrive,
  markAssignment,
  queuedCars,
} from "@/simulation/fleet-frames"
import { EMPTY_FRAME, formatNumber } from "@/simulation/frame"

import { countJams, totalDistance } from "@/solver/demo/assignment-search"

const HISTORY_BUDGET_MS = 6500

function loadPerAisle(problem, { aisles }, assignment) {
  const load = new Map()
  for (const slot of Object.values(assignment)) {
    const aisleId = problem.aisle[slot]
    load.set(aisleId, (load.get(aisleId) ?? 0) + 1)
  }
  return [...load].map(([id, count]) => ({ aisle: aisles[id], count }))
}

export function buildAssignmentOutcome(
  problem,
  context,
  { history, evaluations, computeMs }
) {
  const cars = queuedCars(context)
  const costs = history.map(({ cost }) => cost)
  const first = history[0]
  const final = history[history.length - 1]
  const stepMs = Math.min(900, HISTORY_BUDGET_MS / history.length)

  const statsAt = ({ assignment, cost }) => [
    { label: "Tổng chi phí", value: formatNumber(cost), term: "swarmCost" },
    { label: "Chi phí lúc đầu", value: formatNumber(first.cost) },
    {
      label: "Tổng quãng đường",
      value: formatNumber(totalDistance(problem, assignment)),
    },
    {
      label: "Cặp xe dồn lối",
      value: formatNumber(countJams(problem, assignment)),
      term: "jam",
    },
  ]

  const frames = [
    {
      ...EMPTY_FRAME,
      narration: `${cars.length} xe đang chờ ở cổng`,
      cars,
      stats: statsAt(first),
      costUpTo: 0,
    },
    ...history.map((entry, index) => ({
      ...EMPTY_FRAME,
      durationMs: index === 0 ? 1100 : stepMs,
      narration:
        index === 0
          ? `Phương án đầu: xe nào cũng chọn ô gần nhất, chi phí ${entry.cost}`
          : describeChange(history[index - 1].cost, entry.cost, index),
      cars,
      marks: markAssignment(context.visitors, entry.assignment),
      aisleLoad: loadPerAisle(problem, context, entry.assignment),
      stats: statsAt(entry),
      costUpTo: index,
    })),
  ]
  frames.push(
    ...buildFleetDrive(context, final.assignment, {
      stats: statsAt(final),
      vehicles: null,
      costUpTo: history.length - 1,
      aisleLoad: null,
    })
  )

  return {
    isSuccess: true,
    headline: `Chi phí từ ${first.cost} còn ${final.cost}`,
    advice: null,
    metrics: {
      explored: evaluations ?? null,
      expanded: history.length - 1,
      length: totalDistance(problem, final.assignment),
      cost: final.cost,
    },
    computeMs,
    costHistory: costs,
    path: [],
    frames,
  }
}

function describeChange(before, after, index) {
  if (after > before) {
    return `Lần đổi ${index}: tạm nhận phương án xấu hơn, chi phí ${after}`
  }
  if (after < before) {
    return `Lần đổi ${index}: chi phí giảm còn ${after}`
  }
  return `Lần đổi ${index}: chi phí giữ nguyên ${after}`
}
