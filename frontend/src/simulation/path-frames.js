import { cellOf, describePosition } from "@/lot/layout"
import { LEAD_CAR, ROBOT_ACCENTS } from "@/simulation/fleet"
import { EMPTY_FRAME, formatNumber } from "@/simulation/frame"
import {
  nearestTurn,
  outsideExitPose,
  parkedAngle,
  posesAlong,
  startPose,
} from "@/simulation/motion"

export const DRIVE_MS = 190
const SEARCH_BUDGET_MS = 5200
export const LEAD_ACCENT = ROBOT_ACCENTS[0]

export function describeNode(lot, node) {
  const slot = lot.slotAtMouth(node)
  if (slot) return slot.id
  const gate = lot.gateAt(node)
  return gate ? `cổng ${gate.id}` : describePosition(cellOf(node))
}

export function leadCar(pose, phase) {
  return {
    id: "V1",
    robotId: "R1",
    look: LEAD_CAR,
    accent: LEAD_ACCENT,
    phase,
    ...pose,
  }
}

function markGoals(lot, goals, isNearest) {
  if (isNearest) return []
  return goals.flatMap((goal) => {
    const slot = lot.slotAtMouth(goal)
    return slot ? [{ slotId: slot.id, tone: "goal", accent: LEAD_ACCENT }] : []
  })
}

export function drivePoses(lot, route) {
  const first = startPose(lot, route[0], route[1])
  const goal = route[route.length - 1]
  const goalSlot = lot.slotAtMouth(goal)
  const poses = posesAlong(lot, route, first.angle)
  if (goalSlot && route.length > 1) {
    const last = poses[poses.length - 1]
    last.angle = nearestTurn(last.angle, parkedAngle(goalSlot))
  }
  return { first, poses, goalSlot }
}

export function costsAlong(graph, path) {
  let total = 0
  return path.map((node, index) => {
    if (index > 0) {
      const edge = graph[path[index - 1]]?.find(([next]) => next === node)
      total += edge?.[1] ?? 0
    }
    return total
  })
}

function countReached(start, steps) {
  const reached = new Set([start])
  return steps.map(({ expanded, added }) => {
    reached.add(expanded)
    added.forEach((node) => reached.add(node))
    return reached.size
  })
}

export function buildPathOutcome(problem, lot, result) {
  const { steps, path, cost, computeMs } = result
  const isFound = path.length > 0
  const isNearest = problem.goals.length > 1
  const marks = markGoals(lot, problem.goals, isNearest)
  const start = startPose(lot, problem.start, isFound ? path[1] : undefined)
  const waitingCar = leadCar(start, "waiting")
  const searchMs = Math.min(60, SEARCH_BUDGET_MS / steps.length)
  const reached = countReached(problem.start, steps)
  const costs = costsAlong(problem.graph, path)

  const statsAt = (upTo, moved) => [
    {
      label: "Node đã duyệt",
      value: formatNumber(reached[upTo] ?? 1),
      term: "explored",
    },
    {
      label: "Node đã mở rộng",
      value: formatNumber(upTo + 1),
      term: "expanded",
    },
    { label: "Số bước đi", value: formatNumber(moved), term: "length" },
    {
      label: "Tổng chi phí",
      value: formatNumber(moved === null ? null : costs[moved]),
      term: "cost",
    },
  ]

  const frames = [
    {
      ...EMPTY_FRAME,
      narration: `Sẵn sàng tìm đường từ ${describeNode(lot, problem.start)}`,
      cars: [waitingCar],
      marks,
      stats: statsAt(-1, null),
    },
    ...steps.map((step, upTo) => ({
      ...EMPTY_FRAME,
      durationMs: searchMs,
      narration: `Đang mở rộng ${describeNode(lot, step.expanded)}`,
      cars: [waitingCar],
      search: { steps, upTo },
      marks,
      stats: statsAt(upTo, null),
    })),
  ]
  const lastStep = steps.length - 1
  const search = { steps, upTo: lastStep }
  const metrics = {
    explored: reached[lastStep] ?? 1,
    expanded: steps.length,
    length: isFound ? path.length - 1 : null,
    cost,
  }

  if (!isFound) {
    frames.push({
      ...EMPTY_FRAME,
      durationMs: 400,
      narration: "Đã mở rộng hết các ô tới được mà không gặp đích",
      cars: [waitingCar],
      search,
      marks: marks.map((mark) => ({ ...mark, tone: "rejected" })),
      stats: statsAt(lastStep, null),
    })
    return {
      isSuccess: false,
      headline: isNearest
        ? "Không có đường tới ô trống nào"
        : `Không có đường tới ${describeNode(lot, problem.goals[0])}`,
      advice: `Đã mở rộng hết ${steps.length} ô tới được. Xóa bớt vật cản hoặc chọn đích khác.`,
      metrics,
      computeMs,
      costHistory: null,
      path,
      frames,
    }
  }

  const goal = path[path.length - 1]
  const goalName = describeNode(lot, goal)
  const { poses, goalSlot } = drivePoses(lot, path)
  const foundMarks = goalSlot
    ? [{ slotId: goalSlot.id, tone: "goal", accent: LEAD_ACCENT }]
    : []
  const routeFrom = (index) => [
    { id: "R1", accent: LEAD_ACCENT, nodes: path.slice(index) },
  ]

  frames.push({
    ...EMPTY_FRAME,
    durationMs: 700,
    narration: `Tìm thấy đường tới ${goalName}: ${path.length - 1} bước, chi phí ${cost}`,
    cars: [waitingCar],
    search,
    routes: routeFrom(0),
    marks: foundMarks,
    stats: statsAt(lastStep, 0),
  })
  poses.forEach((pose, index) => {
    const isLast = index === poses.length - 1
    frames.push({
      ...EMPTY_FRAME,
      durationMs: isLast && goalSlot ? DRIVE_MS * 2.2 : DRIVE_MS,
      narration: `R1 dẫn xe tới ${goalName}`,
      cars: [leadCar(pose, isLast && goalSlot ? "parked" : "driving")],
      search,
      routes: routeFrom(index),
      marks: foundMarks,
      stats: statsAt(lastStep, index),
    })
  })
  if (lot.gateAt(goal)?.role === "exit") {
    frames.push({
      ...EMPTY_FRAME,
      durationMs: DRIVE_MS * 2.2,
      narration: `Xe đã ra ${goalName}`,
      cars: [leadCar(outsideExitPose(lot, goal), "gone")],
      search,
      stats: statsAt(lastStep, path.length - 1),
    })
  }

  return {
    isSuccess: true,
    headline: goalSlot ? `Đã đỗ vào ${goalSlot.id}` : `Đã tới ${goalName}`,
    advice: null,
    metrics,
    computeMs,
    costHistory: null,
    path,
    frames,
  }
}
