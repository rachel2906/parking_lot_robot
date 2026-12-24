import { cellOf } from "@/lot/layout"

const OUTSIDE_DISTANCE = 1.55
const QUEUE_SPACING = 1.95

export function slotCenter({ mouth, opensTo }) {
  return { x: mouth[0] + (opensTo === "W" ? 0.5 : -0.5), y: mouth[1] }
}

export function parkedAngle({ opensTo }) {
  return opensTo === "W" ? 0 : 180
}

function pointOf(lot, node) {
  const slot = lot.slotAtMouth(node)
  if (slot) return slotCenter(slot)
  const [x, y] = cellOf(node)
  return { x, y }
}

export function directionOf(from, to) {
  const [fromX, fromY] = cellOf(from)
  const [toX, toY] = cellOf(to)
  if (toX > fromX) return 0
  if (toX < fromX) return 180
  return toY > fromY ? 90 : 270
}

export function nearestTurn(previous, target) {
  const difference = ((((target - previous) % 360) + 540) % 360) - 180
  return previous + difference
}

function outwardOf(lot, node) {
  const gate = lot.gateAt(node)
  return gate && lot.gateSide(gate) === "E" ? 1 : -1
}

export function queuePose(lot, gate, position) {
  const { x, y } = pointOf(lot, gate)
  const outward = outwardOf(lot, gate)
  return {
    x: x + outward * (OUTSIDE_DISTANCE + position * QUEUE_SPACING),
    y,
    angle: outward < 0 ? 0 : 180,
  }
}

export function outsideExitPose(lot, gate) {
  const { x, y } = pointOf(lot, gate)
  const outward = outwardOf(lot, gate)
  return {
    x: x + outward * (OUTSIDE_DISTANCE + 0.6),
    y,
    angle: outward > 0 ? 0 : 180,
  }
}

export function startPose(lot, node, next) {
  if (lot.gateAt(node)?.role === "entry") return queuePose(lot, node, 0)
  const slot = lot.slotAtMouth(node)
  if (slot) {
    return {
      ...slotCenter(slot),
      angle: nearestTurn(0, parkedAngle(slot) + 180),
    }
  }
  return { ...pointOf(lot, node), angle: next ? directionOf(node, next) : 0 }
}

export function posesAlong(lot, route, initialAngle = 0) {
  let angle = initialAngle
  return route.map((node, index) => {
    const next = route.slice(index + 1).find((other) => other !== node)
    if (next) angle = nearestTurn(angle, directionOf(node, next))
    return { ...pointOf(lot, node), angle }
  })
}
