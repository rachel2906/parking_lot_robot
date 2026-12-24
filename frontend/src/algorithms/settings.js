export const DEFAULT_SETTINGS = {
  heuristic: "manhattan",
  heuristicWeight: 1,
  narrowCost: 3,
  jamPenalty: 10,
  startTemperature: 16,
  cooling: 0.96,
  iterations: 140,
  sensorRadius: 3,
  searchDepth: 8,
}

export const HEURISTIC_NAMES = {
  manhattan: "Manhattan",
  euclidean: "Euclid",
  chebyshev: "Chebyshev",
}
