import { manhattan } from "@/solver/demo/path-search"
import { PriorityQueue } from "@/solver/demo/priority-queue"

const HORIZON = 110
const SETTLE_TICKS = 3

export function occupancyOf({ route, tail, isEscorting, staysAtEnd }) {
  const tails = [tail]
  for (let tick = 1; tick < route.length; tick++) {
    const hasMoved = route[tick] !== route[tick - 1]
    tails.push(isEscorting && hasMoved ? route[tick - 1] : tails[tick - 1])
  }
  return {
    heads: route,
    tails,
    lastTick: staysAtEnd ? HORIZON * 2 : route.length - 1 + SETTLE_TICKS,
  }
}

export function nodesAt({ heads, tails, lastTick }, tick) {
  if (tick < 0 || tick > lastTick) return []
  const index = Math.min(tick, heads.length - 1)
  const tail = tails[index]
  return tail ? [heads[index], tail] : [heads[index]]
}

export function holdFor(node, tail, ticks) {
  return { heads: [node], tails: [tail], lastTick: ticks }
}

export function reserve(units) {
  const taken = new Set()
  const lastUse = new Map()
  const permanent = new Set()
  for (const unit of units) {
    const end = Math.min(unit.lastTick, HORIZON * 2)
    if (end === HORIZON * 2) {
      nodesAt(unit, end).forEach((node) => permanent.add(node))
    }
    for (let tick = 0; tick <= end; tick++) {
      for (const node of nodesAt(unit, tick)) {
        taken.add(`${node}@${tick}`)
        lastUse.set(node, Math.max(lastUse.get(node) ?? 0, tick))
      }
    }
  }
  return {
    isFree: (node, tick) =>
      !taken.has(`${node}@${tick - 1}`) &&
      !taken.has(`${node}@${tick}`) &&
      !taken.has(`${node}@${tick + 1}`),
    isQuietFrom: (node, tick) => (lastUse.get(node) ?? -2) < tick - 1,
    permanent,
  }
}

export function planTimed(graph, origin, goal, reservations) {
  const { target, via, isDropOff } = goal
  if (reservations && target !== null) {
    const { permanent } = reservations
    const openGraph = Object.fromEntries(
      Object.entries(graph).map(([node, edges]) => [
        node,
        edges.filter(([next]) => !permanent.has(next)),
      ])
    )
    if (!planTimed(openGraph, origin, goal, null)) return null
  }
  const isFree = (node, tick) =>
    reservations === null || reservations.isFree(node, tick)

  function canRest(node, tick) {
    for (let extra = 1; extra <= SETTLE_TICKS; extra++) {
      if (!isFree(node, tick + extra)) return false
    }
    return true
  }

  function isGoal({ node, tail, tick, hasPassedVia }) {
    if (target === null) {
      const isQuiet = (held) =>
        held === null ||
        reservations === null ||
        reservations.isQuietFrom(held, tick)
      return isQuiet(node) && isQuiet(tail)
    }
    const hasArrived = isDropOff ? tail === target : node === target
    return hasArrived && hasPassedVia && canRest(node, tick)
  }

  function estimate(node, hasPassedVia) {
    if (target === null) return 0
    return via && !hasPassedVia
      ? manhattan(node, via) + manhattan(via, target)
      : manhattan(node, target)
  }

  const keyOf = ({ node, tail, tick, hasPassedVia }) =>
    `${node}|${tail}|${reservations ? tick : 0}|${hasPassedVia}`
  const first = {
    node: origin.node,
    tail: origin.tail,
    tick: 0,
    cost: 0,
    hasPassedVia: via === null || origin.node === via,
  }
  const parents = new Map([[keyOf(first), null]])
  const best = new Map([[keyOf(first), 0]])
  const closed = new Set()
  const open = new PriorityQueue()
  let sequence = 0
  let expanded = 0
  open.push(first, estimate(first.node, first.hasPassedVia), 0, 0)

  while (open.size > 0) {
    const state = open.pop()
    const key = keyOf(state)
    if (closed.has(key)) continue
    closed.add(key)
    expanded += 1
    if (isGoal(state)) {
      const route = []
      let current = state
      while (current) {
        route.unshift(current.node)
        current = parents.get(keyOf(current)) ?? null
      }
      return { route, expanded }
    }
    if (state.tick >= HORIZON) continue
    const { node, tail, tick } = state
    const nextTick = tick + 1
    const moves =
      reservations === null
        ? (graph[node] ?? [])
        : [[node, 1], ...(graph[node] ?? [])]
    for (const [next, stepCost] of moves) {
      if (next === tail || !isFree(next, nextTick)) continue
      const hasMoved = next !== node
      const nextTail = origin.isEscorting && hasMoved ? node : tail
      if (nextTail && !isFree(nextTail, nextTick)) continue
      const candidate = {
        node: next,
        tail: nextTail,
        tick: nextTick,
        cost: state.cost + stepCost,
        hasPassedVia: state.hasPassedVia || next === via,
      }
      const nextKey = keyOf(candidate)
      if (closed.has(nextKey)) continue
      if ((best.get(nextKey) ?? Infinity) <= candidate.cost) continue
      best.set(nextKey, candidate.cost)
      parents.set(nextKey, state)
      const left = estimate(next, candidate.hasPassedVia)
      sequence += 1
      open.push(candidate, candidate.cost + left, left, -sequence)
    }
  }

  return null
}
