import { lotOf, cellOf } from "@/lot/layout"
import { findIdealRoute, goalOf, isRouteUsable } from "@/robots/routes"
import {
  holdFor,
  nodesAt,
  occupancyOf,
  planTimed,
  reserve,
} from "@/robots/space-time"
import {
  changeRobot,
  changeTask,
  findTask,
  heldNodes,
  isImmobile,
  laneGraph,
  report,
} from "@/robots/state"

import { directionOf } from "@/simulation/motion"
import { searchGame } from "@/solver/demo/game-search"

const LOOKAHEAD = 40
const CONFLICT_TICKS = 7
const OLD_ROUTE_TICKS = 12
const MAX_HOLD_TICKS = 12

function unitOf({ robot, route, hasGoal }) {
  return occupancyOf({
    route,
    tail: robot.tail,
    isEscorting: robot.vehicleId !== null,
    staysAtEnd: !hasGoal,
  })
}

function headingAt({ heads }, tick) {
  for (let index = Math.max(tick, 1); index < heads.length; index++) {
    if (heads[index] !== heads[index - 1]) {
      return directionOf(heads[index - 1], heads[index])
    }
  }
  return null
}

export function findClash(lot, first, second) {
  for (let tick = 0; tick <= LOOKAHEAD; tick++) {
    const mine = nodesAt(first, tick)
    const theirs = nodesAt(second, tick)
    const mineNext = nodesAt(first, tick + 1)
    const theirsNext = nodesAt(second, tick + 1)
    const node =
      mine.find((item) => theirs.includes(item) || theirsNext.includes(item)) ??
      mineNext.find((item) => theirs.includes(item))
    if (!node) continue
    const headings = [headingAt(first, tick), headingAt(second, tick)]
    const isHeadOn =
      headings[0] !== null &&
      headings[1] !== null &&
      Math.abs(headings[0] - headings[1]) === 180
    const isNarrow = [node, ...mine, ...theirs].some((item) =>
      lot.isNarrow(cellOf(item))
    )
    return {
      kind: isHeadOn && isNarrow ? "narrow-lane" : "same-cell",
      node,
      tick,
    }
  }
  return null
}

function rankOf(state, robot) {
  const task = findTask(state, robot.taskId)
  const canMove = task !== null && robot.stage !== null
  return [
    canMove ? 0 : 1,
    -(task?.priority ?? 0),
    -robot.priority,
    robot.vehicleId ? 0 : 1,
    Number(robot.id.slice(1)),
  ]
}

function compareRanks(a, b) {
  for (let index = 0; index < a.length; index++) {
    if (a[index] !== b[index]) return a[index] - b[index]
  }
  return 0
}

function yieldCost(state, algorithm, thinker, other) {
  const lot = lotOf(state.map)
  const { turns } = searchGame(algorithm, {
    kind: "game",
    robotRoute: thinker,
    rivalRoute: other,
    narrow: lot.cells
      .filter((cell) => lot.isNarrow(cell))
      .map((cell) => cell.join(",")),
    depth: state.options.settings.searchDepth,
  })
  let position = 0
  let waits = 0
  for (const { robotMove } of turns) {
    if (robotMove === "advance") position += 1
    else if (position < thinker.length - 1) waits += 1
  }
  const isStuck = position < thinker.length - 1
  return {
    waits: isStuck ? Infinity : waits,
    positions: turns.reduce((total, turn) => total + turn.nodes, 0),
  }
}

function describeChange({ loser, before, after, isIdle }) {
  const shorten = (route) =>
    route.filter((node, index) => node !== route[index - 1])
  const oldNodes = shorten(before)
  const newNodes = shorten(after)
  if (isIdle)
    return {
      label: `${loser.id} né`,
      text: `${loser.id} đang rảnh nên né sang chỗ khác.`,
    }
  const isSamePath =
    oldNodes.length === newNodes.length &&
    oldNodes.every((node, index) => node === newNodes[index])
  if (isSamePath) {
    const waits = Math.max(after.length - before.length, 1)
    return {
      label: `${loser.id} chờ`,
      text: `${loser.id} chờ ${waits} nhịp rồi đi tiếp.`,
    }
  }
  const extra = newNodes.length - oldNodes.length
  const isSidestep = oldNodes.every((node) => newNodes.includes(node))
  if (isSidestep) {
    return {
      label: `${loser.id} nhường`,
      text: `${loser.id} né sang bên rồi quay lại, chậm hơn ${after.length - before.length} nhịp.`,
    }
  }
  return {
    label: `${loser.id} đổi đường`,
    text:
      extra > 0
        ? `${loser.id} đi đường khác, dài thêm ${extra} bước.`
        : `${loser.id} đi đường khác, không dài hơn.`,
  }
}

const CONFLICT_TITLES = {
  "same-cell": "sắp vào cùng một ô",
  "narrow-lane": "đối đầu trong lối hẹp",
  "same-slot": "cùng muốn một ô đỗ",
}

function recordDecision(state, decision, judge) {
  const { winner, loser, clash, isIdle } = decision
  const { label, text } = describeChange(decision)
  const reason = isIdle
    ? ""
    : judge
      ? ` ${judge} chọn ${winner.id} đi trước.`
      : ` ${winner.id} được ưu tiên.`
  const next = report(
    state,
    isIdle ? "info" : "warning",
    `${winner.id} và ${loser.id} ${CONFLICT_TITLES[clash.kind]}`,
    `${text}${reason}`
  )
  return {
    ...next,
    conflicts: [
      ...next.conflicts,
      {
        id: `${next.tick}-${loser.id}-${winner.id}`,
        kind: clash.kind,
        node: clash.node,
        label,
        until: next.tick + Math.max(CONFLICT_TICKS, Math.min(clash.tick, 14)),
      },
    ],
    totals: { ...next.totals, conflicts: next.totals.conflicts + 1 },
  }
}

function prepareDrafts(initial) {
  let state = initial
  const graph = laneGraph(state)
  const drafts = []

  for (const robot of initial.robots) {
    if (isImmobile(robot)) continue
    const goal = goalOf(state, robot)
    const isDodging = robot.route.length > 1 && robot.route[0] === robot.node
    const idleDraft = {
      robot,
      route: isDodging ? robot.route : [robot.node],
      hasGoal: false,
    }
    if (!goal?.target) {
      drafts.push(idleDraft)
      continue
    }
    if (isRouteUsable(graph, robot, goal)) {
      drafts.push({ robot, route: robot.route, hasGoal: true })
      continue
    }
    if (robot.stuckVersion === state.worldVersion) {
      drafts.push(idleDraft)
      continue
    }
    const ideal = findIdealRoute(state, graph, robot, goal)
    state = applyIdeal(state, robot, ideal)
    drafts.push(
      ideal.route ? { robot, route: ideal.route, hasGoal: true } : idleDraft
    )
  }
  return { state, drafts }
}

function applyIdeal(state, robot, { route, explored, expanded, mission }) {
  const wasDriving = robot.route.length > 2
  const { totals } = state
  let next = {
    ...state,
    totals: {
      ...totals,
      explored: totals.explored + explored,
      expanded: totals.expanded + expanded,
      replans: totals.replans + (wasDriving ? 1 : 0),
    },
  }
  if (!route) {
    next = report(
      next,
      "danger",
      `${robot.id} không có đường đi`,
      "Mọi lối tới đích đều bị chặn. Robot đứng chờ tới khi bản đồ thay đổi."
    )
    if (robot.taskId) {
      next = changeTask(next, robot.taskId, { note: "Không có đường tới đích" })
    }
    return changeRobot(next, robot.id, {
      stuckVersion: state.worldVersion,
      mission: null,
      route: [robot.node],
    })
  }
  const oldRoute = wasDriving
    ? { nodes: robot.route, until: state.tick + OLD_ROUTE_TICKS }
    : robot.oldRoute
  if (wasDriving) {
    next = report(
      next,
      "warning",
      `${robot.id} đổi đường`,
      `${REPLANNER_NAMES[state.options.replanner]} mở rộng ${expanded} ô, đường mới ${route.length - 1} bước (cũ ${robot.route.length - 1} bước).`
    )
  }
  return changeRobot(next, robot.id, { mission, oldRoute, stuckVersion: null })
}

const REPLANNER_NAMES = {
  "replan-a-star": "A*",
  "d-star-lite": "D* Lite",
  "online-lrta": "LRTA*",
}

function sweep(state, order, isSettledPair, holdTicks) {
  const lot = lotOf(state.map)
  const graph = laneGraph(state)
  const placed = []
  const decisions = []

  const originOf = ({ node, tail, vehicleId }) => ({
    node,
    tail,
    isEscorting: vehicleId !== null,
  })

  function clearWay(draft, waiting) {
    const { robot } = draft
    const goal = draft.hasGoal ? goalOf(state, robot) : null
    const isLeading = placed.length === 0 && holdTicks > 0
    const plan =
      isLeading && goal
        ? planTimed(
            graph,
            originOf(robot),
            goal,
            reserve(
              waiting.map(({ robot: other }) =>
                holdFor(other.node, other.tail, holdTicks)
              )
            )
          )
        : null
    const route = plan?.route ?? draft.route
    const isNextHeld =
      route.length > 1 &&
      route[1] !== route[0] &&
      waiting.some(({ robot: other }) => heldNodes(other).includes(route[1]))
    return { ...draft, route: isNextHeld ? [route[0], ...route] : route }
  }

  for (const [index, wanted] of order.entries()) {
    const draft = clearWay(wanted, order.slice(index + 1))
    const occupancy = unitOf(draft)
    let clash = null
    let rival = null
    for (const other of placed) {
      const found = findClash(lot, other.occupancy, occupancy)
      if (found && (!clash || found.tick < clash.tick)) {
        clash = found
        rival = other.draft
      }
    }
    if (!clash || !rival) {
      placed.push({ draft, occupancy })
      continue
    }
    const { robot } = draft
    const canArbitrate =
      clash.kind === "narrow-lane" && draft.hasGoal && rival.hasGoal
    if (canArbitrate && !isSettledPair(rival.robot.id, robot.id)) {
      return { kind: "ask", first: rival, second: draft }
    }
    const goal = draft.hasGoal ? goalOf(state, robot) : null
    const plan = planTimed(
      graph,
      originOf(robot),
      goal ?? { target: null, via: null, isDropOff: false },
      reserve(placed.map((item) => item.occupancy))
    )
    if (!plan) return { kind: "stuck", robotId: robot.id, decisions }
    const changed = { ...draft, route: plan.route }
    decisions.push({
      winner: rival.robot,
      loser: robot,
      clash,
      before: draft.route,
      after: plan.route,
      isIdle: !draft.hasGoal,
    })
    placed.push({ draft: changed, occupancy: unitOf(changed) })
  }
  return {
    kind: "ok",
    routes: new Map(placed.map(({ draft }) => [draft.robot.id, draft])),
    decisions,
  }
}

export function coordinate(initial) {
  const prepared = prepareDrafts(initial)
  let { state } = prepared
  const { drafts } = prepared
  const { arbitration } = state.options
  const promoted = []
  const verdicts = new Map()
  const pairKey = (a, b) => [a, b].sort().join("|")
  const ranks = new Map(
    drafts.map(({ robot }) => [robot.id, rankOf(state, robot)])
  )

  function orderDrafts() {
    const position = (id) => {
      const index = promoted.indexOf(id)
      return index < 0 ? promoted.length : index
    }
    const sorted = [...drafts].sort(
      (a, b) =>
        position(a.robot.id) - position(b.robot.id) ||
        compareRanks(ranks.get(a.robot.id), ranks.get(b.robot.id))
    )
    for (const [key, { winnerId }] of verdicts) {
      const loserId = key.split("|").find((id) => id !== winnerId)
      if (promoted.includes(loserId) || promoted.includes(winnerId)) continue
      const winnerAt = sorted.findIndex(({ robot }) => robot.id === winnerId)
      const loserAt = sorted.findIndex(({ robot }) => robot.id === loserId)
      if (winnerAt > loserAt) {
        const [winner] = sorted.splice(winnerAt, 1)
        sorted.splice(loserAt, 0, winner)
      }
    }
    return sorted
  }

  const attempts = drafts.length * 3 + 3
  let promotions = 0
  for (let attempt = 0; attempt < attempts; attempt++) {
    const result = sweep(
      state,
      orderDrafts(),
      (a, b) => verdicts.has(pairKey(a, b)),
      Math.min(promotions * 2, MAX_HOLD_TICKS)
    )
    if (result.kind === "ask") {
      const { first, second } = result
      const key = pairKey(first.robot.id, second.robot.id)
      if (arbitration === "priority") {
        verdicts.set(key, { winnerId: first.robot.id, judge: null })
        continue
      }
      const firstCost = yieldCost(state, arbitration, first.route, second.route)
      const secondCost = yieldCost(
        state,
        arbitration,
        second.route,
        first.route
      )
      state = {
        ...state,
        totals: {
          ...state.totals,
          gamePositions:
            state.totals.gamePositions +
            firstCost.positions +
            secondCost.positions,
        },
      }
      const winner = firstCost.waits < secondCost.waits ? second : first
      verdicts.set(key, {
        winnerId: winner.robot.id,
        judge: arbitration === "minimax" ? "Minimax" : "Alpha-Beta",
      })
      continue
    }
    if (result.kind === "stuck") {
      if (promoted[0] === result.robotId) break
      const known = promoted.indexOf(result.robotId)
      if (known >= 0) promoted.splice(known, 1)
      promoted.unshift(result.robotId)
      promotions += 1
      continue
    }
    for (const decision of result.decisions) {
      const verdict = verdicts.get(
        pairKey(decision.winner.id, decision.loser.id)
      )
      state = recordDecision(state, decision, verdict?.judge ?? null)
      const isDetour = decision.after.some(
        (node) => !decision.before.includes(node)
      )
      if (!decision.isIdle && isDetour) {
        state = changeRobot(state, decision.loser.id, {
          oldRoute: {
            nodes: decision.before,
            until: state.tick + OLD_ROUTE_TICKS,
          },
        })
      }
    }
    return assignRoutes(state, result.routes)
  }
  return assignRoutes(
    state,
    new Map(drafts.map((draft) => [draft.robot.id, draft]))
  )
}

function assignRoutes(state, routes) {
  return {
    ...state,
    robots: state.robots.map((robot) => {
      const draft = routes.get(robot.id)
      return draft ? { ...robot, route: draft.route } : robot
    }),
  }
}
