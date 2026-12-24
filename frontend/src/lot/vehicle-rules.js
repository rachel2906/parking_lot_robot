import { SIZE_RANK } from "@/lot/layout"

export const MISMATCH_LABELS = {
  "too-small": "quá nhỏ",
  "no-charger": "không có trạm sạc",
  "charger-only": "chỉ dành cho xe cần sạc",
  "priority-only": "cần mức ưu tiên cao hơn",
  "needs-priority-slot": "không phải ô ưu tiên",
  "oversized-slot": "để dành cho xe lớn",
  "far-from-exit": "gần cổng ra khác hơn",
  unavailable: "đã có xe hoặc đã đặt trước",
  unreachable: "không có đường tới",
  "dead-end": "ở ngõ cụt",
}

export function findSlotMismatch(vehicle, slot) {
  if (SIZE_RANK[vehicle.size] > SIZE_RANK[slot.maxSize]) return "too-small"
  if (vehicle.needsCharging && slot.kind !== "ev") return "no-charger"
  if (!vehicle.needsCharging && slot.kind === "ev") return "charger-only"
  if (vehicle.priority < slot.priority) return "priority-only"
  if (vehicle.priority === 3 && !vehicle.needsCharging && slot.kind !== "vip") {
    return "needs-priority-slot"
  }
  if (vehicle.size !== "large" && slot.kind === "large") {
    return "oversized-slot"
  }
  return null
}

export function describeNeeds(vehicle) {
  const needs = [
    vehicle.size === "large" ? "ô rộng, không sát xe lớn khác" : null,
    vehicle.needsCharging ? "có trạm sạc" : null,
    vehicle.priority === 3 && !vehicle.needsCharging ? "ô ưu tiên" : null,
    vehicle.exitGateId ? `gần cổng ${vehicle.exitGateId}` : null,
  ].filter((need) => need !== null)
  const text = needs.length > 0 ? needs.join(", ") : "ô thường"
  return text[0].toUpperCase() + text.slice(1)
}
