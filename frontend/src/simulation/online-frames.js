import { describeIncident, describeObstacle } from "@/lot/incident-text"
import { cellOf, nodeId } from "@/lot/layout"

import { EMPTY_FRAME, formatNumber } from "@/simulation/frame"

import {
  describeNode,
  drivePoses,
  DRIVE_MS,
  LEAD_ACCENT,
  leadCar,
} from "@/simulation/path-frames"

const LONG_DRIVE_BUDGET_MS = 16000
const REPLAN_MS = 1100
const OLD_ROUTE_STEPS = 12

function toSearch(nodes) {
  return {
    steps: nodes.map((expanded) => ({ expanded, added: [] })),
    upTo: nodes.length - 1,
  }
}

function createTimeline({ setup }) {
  const incidents = setup.incidents
    .filter(({ kind }) => kind !== "robot-down" && kind !== "narrow-duel")
    .sort((a, b) => a.at - b.at)
  let obstacles = setup.obstacles
  let closedGates = setup.closedGates
  let occupied = setup.occupied
  let next = 0

  return function advanceTo(step) {
    const fired = []
    while (next < incidents.length && incidents[next].at <= step) {
      const incident = incidents[next]
      fired.push(incident)
      next += 1
      const { cell, gateId, slotId, kind } = incident
      if (cell) {
        obstacles = [...obstacles, { cell, kind: kind }]
      }
      if (gateId) closedGates = [...closedGates, gateId]
      if (slotId) occupied = [...occupied, slotId]
    }
    return { fired, obstacles, closedGates, occupied }
  }
}

export function buildOnlineOutcome(
  problem,
  context,
  { steps, reached, computeMs }
) {
  const { lot, settings } = context
  const nodes = steps.map(({ node }) => node)
  const { first, poses } = drivePoses(lot, nodes)
  const advanceTo = createTimeline(context)
  const learnsByWalking = steps.every(({ expanded }) => expanded.length <= 1)
  const driveMs = Math.min(DRIVE_MS, LONG_DRIVE_BUDGET_MS / steps.length)
  const finalGoal = steps[steps.length - 1].goal
  const events = []
  const calculated = new Set()
  const seen = []
  let expandedCount = 0
  let detourCount = 0
  let cost = 0
  let alert = null
  let oldRoute = null

  const statsAt = (moved) => [
    {
      label: "Node đã duyệt",
      value: formatNumber(calculated.size),
      term: "explored",
    },
    {
      label: "Node đã mở rộng",
      value: formatNumber(expandedCount),
      term: "expanded",
    },
    { label: "Số bước đi", value: formatNumber(moved), term: "length" },
    { label: "Tổng chi phí", value: formatNumber(cost), term: "cost" },
    { label: "Vật cản đã gặp", value: formatNumber(seen.length) },
    {
      label: "Lần đổi đường",
      value: formatNumber(detourCount),
      term: "replan",
    },
  ]
  const marksFor = (goal) => {
    const slot = lot.slotAtMouth(goal)
    return slot ? [{ slotId: slot.id, tone: "goal", accent: LEAD_ACCENT }] : []
  }

  function report(at, event) {
    const entry = { ...event, id: `e${events.length}`, at }
    events.push(entry)
    if (entry.tone === "warning" || entry.tone === "danger") alert = entry
    return entry
  }

  const start = advanceTo(-1)
  const frames = [
    {
      ...EMPTY_FRAME,
      narration: `Sẵn sàng đi từ ${describeNode(lot, problem.start)} tới ${describeNode(lot, problem.goal)}`,
      cars: [leadCar(first, "waiting")],
      marks: marksFor(problem.goal),
      seenObstacles: [],
      stats: statsAt(0),
      obstacles: start.obstacles,
      closedGates: start.closedGates,
      occupied: start.occupied,
    },
  ]

  steps.forEach((step, index) => {
    const world = advanceTo(index)
    for (const incident of world.fired) {
      report(index, {
        tone: "info",
        title: describeIncident(incident),
        detail: `Phát sinh ở bước ${index}`,
      })
    }
    seen.push(...step.discovered)
    expandedCount += step.expanded.length
    step.expanded.forEach((node) => calculated.add(node))
    if (index > 0) {
      cost += lot.isNarrow(cellOf(step.node)) ? settings.narrowCost : 1
    }
    const previousPlan = steps[index - 1]?.plan ?? []
    const blocker = previousPlan.find((node) => step.discovered.includes(node))
    const isDetour = index > 0 && blocker !== undefined
    const isReplan = step.expanded.length > 1
    if (isDetour || step.goalChange) {
      detourCount += 1
      if (previousPlan.length > 2) {
        oldRoute = {
          line: {
            id: "R1-old",
            accent: LEAD_ACCENT,
            nodes: previousPlan.slice(1),
          },
          until: index + OLD_ROUTE_STEPS,
        }
      }
      report(
        index,
        step.goalChange
          ? explainGoalChange(step, context)
          : explainDetour(step, blocker, previousPlan, world.obstacles)
      )
    }
    const isOnlySeen =
      step.discovered.length > 0 && !isDetour && !step.goalChange
    if (isOnlySeen) {
      const spotted = world.obstacles.filter(({ cell }) =>
        step.discovered.includes(nodeId(cell))
      )
      report(index, {
        tone: learnsByWalking ? "warning" : "info",
        title: spotted
          .map(({ cell, kind }) => describeObstacle(kind, cell))
          .join(", "),
        detail: learnsByWalking
          ? "LRTA* chọn từng bước một nên chỉ cần bỏ ô này khỏi các bước tới."
          : "Đường đang đi không qua ô này nên giữ nguyên.",
      })
    }
    if (oldRoute && index > oldRoute.until) oldRoute = null

    const goalSlot = lot.slotAtMouth(step.goal)
    const isParked = reached && index === steps.length - 1 && goalSlot !== null

    frames.push({
      ...EMPTY_FRAME,
      durationMs: isReplan ? REPLAN_MS : driveMs,
      narration: describeStep(
        step,
        isDetour,
        isReplan,
        describeNode(lot, step.goal)
      ),
      cars: [leadCar(poses[index], isParked ? "parked" : "driving")],
      search: isReplan
        ? toSearch(step.expanded)
        : learnsByWalking
          ? toSearch([...new Set(nodes.slice(0, index + 1))])
          : null,
      routes:
        step.plan.length > 1
          ? [{ id: "R1", accent: LEAD_ACCENT, nodes: step.plan }]
          : [],
      oldRoutes: oldRoute ? [oldRoute.line] : [],
      marks: marksFor(step.goal),
      seenObstacles: [...seen],
      obstacles: world.obstacles,
      closedGates: world.closedGates,
      occupied: world.occupied,
      bubble:
        isDetour || step.goalChange
          ? {
              carId: "V1",
              text: step.goalChange ? "Đổi đích" : "Lối bị chặn",
              isYielding: true,
            }
          : null,
      stats: statsAt(index),
      events: [...events],
      alert,
    })
  })

  const goalName = describeNode(lot, finalGoal)
  if (!reached) {
    const lastFrame = frames[frames.length - 1]
    const failure = report(steps.length - 1, {
      tone: "danger",
      title: `Không tới được ${goalName}`,
      detail: "Robot dừng tại chỗ và chờ người vận hành mở lại lối đi.",
    })
    frames.push({
      ...lastFrame,
      durationMs: 500,
      narration: "Robot dừng lại vì không còn đường nào tới đích",
      marks: lastFrame.marks.map((mark) => ({ ...mark, tone: "rejected" })),
      routes: [],
      events: [...events],
      alert: failure,
    })
  }
  const lostEveryGoal = steps.some(
    ({ goalChange }) => goalChange && goalChange.goal === null
  )

  return {
    isSuccess: reached,
    headline: reached
      ? `Tới ${goalName} sau ${steps.length - 1} bước`
      : `Không tới được ${goalName}`,
    advice: reached
      ? null
      : lostEveryGoal
        ? "Đích vừa mất và không còn ô hoặc cổng nào thay thế được."
        : learnsByWalking
          ? `Robot đi ${steps.length - 1} bước vẫn chưa tới. LRTA* không tự biết đích bị cô lập nên phải giới hạn số bước.`
          : "Mọi lối tới đích đều bị chặn. Xóa bớt vật cản hoặc chọn đích khác.",
    metrics: {
      explored: calculated.size,
      expanded: expandedCount,
      length: steps.length - 1,
      cost,
    },
    computeMs,
    costHistory: null,
    path: nodes,
    frames,
  }
}

function explainDetour(step, blocker, previousPlan, obstacles) {
  const obstacle = obstacles.find(({ cell }) => nodeId(cell) === blocker)
  const cause = obstacle
    ? describeObstacle(obstacle.kind, obstacle.cell)
    : "Lối phía trước bị chặn"
  const before = previousPlan.length - 2
  const after = step.plan.length - 1
  return {
    tone: "warning",
    title: cause,
    detail:
      step.expanded.length < 2
        ? "Chọn ô kề khác có ước lượng tốt nhất rồi đi tiếp."
        : after < 1
          ? `Tính lại ${step.expanded.length} ô nhưng không còn đường nào tới đích.`
          : `Tính lại ${step.expanded.length} ô, đường mới còn ${after} bước (cũ ${before} bước).`,
  }
}

function explainGoalChange({ goalChange, plan }, { lot }) {
  const { incident, goal, previousGoal } = goalChange
  return {
    tone: goal ? "warning" : "danger",
    title: incident
      ? describeIncident(incident)
      : `Không còn đường tới ${describeNode(lot, previousGoal)}`,
    detail: goal
      ? `Chuyển đích sang ${describeNode(lot, goal)}${plan.length > 2 ? `, còn ${plan.length - 1} bước` : ""}.`
      : "Không còn đích thay thế nào.",
  }
}

function describeStep(step, isDetour, isReplan, goalName) {
  if (step.goalChange) return `Đích cũ không dùng được, chuyển sang ${goalName}`
  if (isDetour) return "Phát hiện lối phía trước bị chặn, tìm đường khác"
  if (step.discovered.length > 0) {
    return "Thấy vật cản, đường đang đi vẫn dùng được"
  }
  if (isReplan) return `Lập đường tới ${goalName}`
  return `R1 dẫn xe tới ${goalName}`
}
