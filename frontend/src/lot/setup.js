import { lotOf, nodeId } from "@/lot/layout"

export function isMultiVehicle(functionId) {
  return functionId === "arrange" || functionId === "allocate"
}

export function usesGoalChoice(functionId) {
  return (
    functionId === "scan" || functionId === "guide" || functionId === "adapt"
  )
}

export function openGates(setup, role) {
  return setup.map.gates.filter(
    (gate) => gate.role === role && !setup.closedGates.includes(gate.id)
  )
}

export function resolveStart(setup) {
  const { start } = setup
  const lot = lotOf(setup.map)
  if (start.kind === "cell") {
    return {
      node: nodeId(start.cell),
      gateId: null,
      slotId: null,
      isRerouted: false,
    }
  }
  if (start.kind === "slot" && lot.hasSlot(start.slotId)) {
    return {
      node: nodeId(lot.findSlot(start.slotId).mouth),
      gateId: null,
      slotId: start.slotId,
      isRerouted: false,
    }
  }
  const wanted = start.kind === "gate" ? start.gateId : null
  const candidates = openGates(setup, "entry")
  const chosen = candidates.find((gate) => gate.id === wanted) ?? candidates[0]
  if (!chosen) return null
  return {
    node: nodeId(chosen.cell),
    gateId: chosen.id,
    slotId: null,
    isRerouted: wanted !== null && chosen.id !== wanted,
  }
}

export function freeSlots(setup) {
  const unavailable = new Set([...setup.occupied, ...setup.reserved])
  return setup.map.slots.filter((slot) => !unavailable.has(slot.id))
}

export function obstacleNodes(setup) {
  return new Set(setup.obstacles.map(({ cell }) => nodeId(cell)))
}
