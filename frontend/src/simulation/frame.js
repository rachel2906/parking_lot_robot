export const EMPTY_FRAME = {
  durationMs: 0,
  narration: "",
  cars: [],
  robots: [],
  search: null,
  routes: [],
  oldRoutes: [],
  conflicts: [],
  marks: [],
  aisleLoad: null,
  seenObstacles: null,
  obstacles: null,
  closedGates: null,
  occupied: null,
  bubble: null,
  stats: [],
  vehicles: null,
  costUpTo: null,
  scores: null,
  events: [],
  alert: null,
}

export function formatNumber(value, digits = 0) {
  if (value === null || !Number.isFinite(value)) return "–"
  return value.toLocaleString("vi-VN", { maximumFractionDigits: digits })
}

export function formatMs(value) {
  if (value === null) return "–"
  return value < 0.001 ? "< 0,001 ms" : `${formatNumber(value, 3)} ms`
}
