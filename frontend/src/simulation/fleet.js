import { describeNeeds } from "@/lot/vehicle-rules"

export const ROBOT_ACCENTS = [
  "var(--robot-1)",
  "var(--robot-2)",
  "var(--robot-3)",
  "var(--robot-4)",
  "var(--robot-5)",
  "var(--robot-6)",
  "var(--robot-7)",
  "var(--robot-8)",
]

export const LEAD_CAR = { body: "sedan", paint: "blue" }
export const RIVAL_CAR = { body: "hatchback", paint: "red" }

const STANDARD_LOOKS = [
  { body: "sedan", paint: "blue" },
  { body: "hatchback", paint: "orange" },
  { body: "taxi", paint: "yellow" },
  { body: "sedan", paint: "red" },
  { body: "hatchback", paint: "sky" },
  { body: "sedan", paint: "silver" },
  { body: "hatchback", paint: "green" },
  { body: "sedan", paint: "orange" },
]

const LOOK_BY_KIND = {
  large: { body: "pickup", paint: "silver" },
  ev: { body: "hatchback", paint: "green" },
  vip: { body: "sedan", paint: "slate" },
}

const PAINT_BY_NUMBER = ["blue", "orange", "red", "sky", "silver", "green"]

function numberOf(id) {
  return Number(id.replace(/\D/g, "")) || 0
}

export function accentOf(robotId) {
  const number = Math.max(numberOf(robotId), 1)
  return ROBOT_ACCENTS[(number - 1) % ROBOT_ACCENTS.length]
}

export function lookOf(vehicle) {
  if (vehicle.type === "taxi") return { body: "taxi", paint: "yellow" }
  if (vehicle.needsCharging) return { body: vehicle.type, paint: "green" }
  if (vehicle.priority === 3) return { body: vehicle.type, paint: "slate" }
  if (vehicle.type === "pickup") return { body: "pickup", paint: "silver" }
  if (vehicle.type === "van") return { body: "van", paint: "slate" }
  return {
    body: vehicle.type,
    paint: PAINT_BY_NUMBER[(numberOf(vehicle.id) - 1) % PAINT_BY_NUMBER.length],
  }
}

export function createVisitors(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `V${index + 1}`,
    robotId: `R${index + 1}`,
    look: STANDARD_LOOKS[index],
    accent: ROBOT_ACCENTS[index],
    requirement: "Ô thường",
  }))
}

export function toVisitors(vehicles) {
  return vehicles.map((vehicle, index) => ({
    id: vehicle.id,
    robotId: `R${index + 1}`,
    look: lookOf(vehicle),
    accent: ROBOT_ACCENTS[index],
    requirement: describeNeeds(vehicle),
  }))
}

export function parkedLook(slotId, kind) {
  const number = numberOf(slotId)
  if (kind !== "standard") {
    const isVan = kind === "large" && number % 2 === 0
    return isVan ? { body: "van", paint: "slate" } : LOOK_BY_KIND[kind]
  }
  return STANDARD_LOOKS[(number * 5 + (number >> 2)) % STANDARD_LOOKS.length]
}
