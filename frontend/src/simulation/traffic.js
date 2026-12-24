import { manhattan } from "@/solver/demo/path-search"
import { PriorityQueue } from "@/solver/demo/priority-queue"

const HEADWAY = 2
const HORIZON = 160

function createReservations() {
  const taken = new Set()
  const key = (node, tick) => `${node}@${tick}`
  return {
    isFree(node, from) {
      for (let tick = from; tick <= from + HEADWAY; tick++) {
        if (taken.has(key(node, tick))) return false
      }
      return true
    },
    reserve(route, departure) {
      route.forEach((node, index) => {
        for (let extra = 0; extra <= HEADWAY; extra++) {
          taken.add(key(node, departure + index + extra))
        }
      })
    },
  }
}

function planTimedRoute(lot, graph, { gate, goal }, departure, reservations) {
  if (!reservations.isFree(gate, departure)) return null
  const stateKey = (node, tick) => `${node}@${tick}`
  const open = new PriorityQueue()
  const parents = new Map([[stateKey(gate, departure), null]])
  const closed = new Set()
  open.push({ node: gate, tick: departure, cost: 0 }, manhattan(gate, goal), 0)

  while (open.size > 0) {
    const { node, tick, cost } = open.pop()
    const state = stateKey(node, tick)
    if (closed.has(state)) continue
    closed.add(state)
    if (node === goal) {
      const route = []
      let current = state
      while (current) {
        route.unshift(current.split("@")[0])
        current = parents.get(current) ?? null
      }
      return route
    }
    if (tick - departure > HORIZON) continue
    const moves = lot.slotAtMouth(node) ? [] : [[node, 1], ...graph[node]]
    for (const [next, stepCost] of moves) {
      const nextState = stateKey(next, tick + 1)
      if (closed.has(nextState) || !reservations.isFree(next, tick + 1)) {
        continue
      }
      if (lot.slotAtMouth(next) && next !== goal) continue
      if (!parents.has(nextState)) parents.set(nextState, state)
      const nextCost = cost + stepCost
      open.push(
        { node: next, tick: tick + 1, cost: nextCost },
        nextCost + manhattan(next, goal),
        manhattan(next, goal)
      )
    }
  }

  return null
}

export function scheduleTrips(lot, graph, trips) {
  const reservations = createReservations()
  const lastDeparture = new Map()

  return trips.map((trip) => {
    const earliest = (lastDeparture.get(trip.gate) ?? -1) + 1
    for (let departure = earliest; departure < earliest + 80; departure++) {
      const nodes = planTimedRoute(lot, graph, trip, departure, reservations)
      if (!nodes) continue
      reservations.reserve(nodes, departure)
      lastDeparture.set(trip.gate, departure)
      return { vehicleId: trip.vehicleId, departure, nodes }
    }
    throw new Error(`Không xếp được lịch chạy cho ${trip.vehicleId}`)
  })
}
