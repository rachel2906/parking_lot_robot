import { nodeId } from "@/lot/layout"

export const DEFAULT_NARROW_COST = 3

const VECTORS = [
  ["E", [1, 0]],
  ["S", [0, 1]],
  ["W", [-1, 0]],
  ["N", [0, -1]],
]

const OPPOSITE = { N: "S", S: "N", E: "W", W: "E" }

export function buildGraph(
  lot,
  { blocked, narrowCost, enterableSlots = [], exitedSlot = null }
) {
  const graph = {}
  const costOf = (cell) => (lot.isNarrow(cell) ? narrowCost : 1)
  const isAgainstLane = (cell, heading) =>
    lot.laneHeading(cell) === OPPOSITE[heading]

  for (const cell of lot.cells) {
    const node = nodeId(cell)
    if (!lot.isDrivable(cell) || blocked.has(node)) continue
    graph[node] = []
    for (const [heading, [dx, dy]] of VECTORS) {
      const next = [cell[0] + dx, cell[1] + dy]
      if (!lot.isDrivable(next) || blocked.has(nodeId(next))) continue
      if (isAgainstLane(cell, heading) || isAgainstLane(next, heading)) continue
      graph[node].push([nodeId(next), costOf(next)])
    }
  }

  for (const slot of enterableSlots) {
    const mouth = nodeId(slot.mouth)
    graph[mouth] ??= []
    graph[nodeId(slot.access)]?.push([mouth, 1])
  }

  if (exitedSlot) {
    const mouth = nodeId(exitedSlot.mouth)
    const access = nodeId(exitedSlot.access)
    graph[mouth] ??= []
    if (graph[access]) graph[mouth].push([access, costOf(exitedSlot.access)])
  }

  return graph
}
