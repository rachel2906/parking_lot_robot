import { describePosition } from "@/lot/layout"

export const INCIDENT_NAMES = {
  barrier: "Đường bị chặn",
  pedestrian: "Người đi bộ",
  "broken-car": "Xe hỏng",
  "gate-closed": "Đóng cổng",
  "slot-taken": "Ô đỗ bị chiếm",
  "robot-down": "Robot hỏng",
  "narrow-duel": "Hai robot, một lối hẹp",
}

export function describeObstacle(kind, cell) {
  const name = {
    barrier: "Rào chắn",
    pedestrian: "Người đi bộ",
    "broken-car": "Xe hỏng",
  }[kind]
  return `${name} ở ${describePosition(cell)}`
}

export function describeIncident(incident) {
  const { kind, cell, gateId, slotId, robotId } = incident
  if (cell) return describeObstacle(kind, cell)
  if (gateId) return `Cổng ${gateId} đóng`
  if (slotId) return `${slotId} bị xe khác chiếm`
  if (robotId) return `${robotId} ngừng hoạt động`
  return INCIDENT_NAMES[kind]
}
