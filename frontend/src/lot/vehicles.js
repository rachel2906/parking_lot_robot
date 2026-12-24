const CAR = {
  type: "sedan",
  size: "medium",
  needsCharging: false,
  priority: 1,
  exitGateId: null,
}

export const MAX_VEHICLES = 8

export function createVehicle(id, change = {}) {
  return { ...CAR, id, ...change }
}

export function createDefaultVehicles(exitGateId, count = 6) {
  const templates = [
    {},
    { priority: 3 },
    { type: "pickup", size: "large" },
    { type: "hatchback", needsCharging: true },
    { type: "pickup", size: "large" },
    { priority: 3, exitGateId },
    { type: "taxi" },
    { type: "hatchback", needsCharging: true },
  ]
  return templates
    .slice(0, count)
    .map((template, index) => createVehicle(`V${index + 1}`, template))
}

export const VEHICLE_TYPE_NAMES = {
  sedan: "Xe con",
  hatchback: "Xe nhỏ gọn",
  taxi: "Taxi",
  pickup: "Bán tải",
  van: "Xe van",
}
