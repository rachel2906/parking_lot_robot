import { nodeId } from "@/lot/layout"

export const DEFAULT_NARROW_COST = 3

const VECTORS = [
  ["E", [1, 0]],
  ["S", [0, 1]],
  ["W", [-1, 0]],
  ["N", [0, -1]],
]

const OPPOSITE = {
  N: "S",
  S: "N",
  E: "W",
  W: "E",
}

export function moveCost(from, to) {
  const dx = Math.abs(to[0] - from[0])
  const dy = Math.abs(to[1] - from[1])

  return dx * 2 + dy * 3
}

export function buildGraph(
  lot,
  { blocked, enterableSlots = [], exitedSlot = null }
) {
  const graph = {}

  const isAgainstLane = (cell, heading) =>
    lot.laneHeading(cell) === OPPOSITE[heading]

  for (const cell of lot.cells) {
    const node = nodeId(cell)

    if (!lot.isDrivable(cell) || blocked.has(node)) {
      continue
    }

    graph[node] = []

    for (const [heading, [dx, dy]] of VECTORS) {
      const next = [
        cell[0] + dx,
        cell[1] + dy,
      ]

      if (!lot.isDrivable(next) || blocked.has(nodeId(next))) {
        continue
      }

      if (isAgainstLane(cell, heading) || isAgainstLane(next, heading)) {
        continue
      }

      graph[node].push([
        nodeId(next),
        moveCost(cell, next),
      ])
    }
  }

  for (const slot of enterableSlots) {
    const mouth = nodeId(slot.mouth)
    const access = nodeId(slot.access)

    if (!graph[mouth]) {
      graph[mouth] = []
    }

    if (graph[access]) {
      graph[access].push([
        mouth,
        moveCost(slot.access, slot.mouth),
      ])
    }
  }

  if (exitedSlot) {
    const mouth = nodeId(exitedSlot.mouth)
    const access = nodeId(exitedSlot.access)

    if (!graph[mouth]) {
      graph[mouth] = []
    }

    if (graph[access]) {
      graph[mouth].push([
        access,
        moveCost(exitedSlot.mouth, exitedSlot.access),
      ])
    }
  }

  return graph
}