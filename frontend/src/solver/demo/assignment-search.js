import { createRandom } from "@/lot/random"

export function countJams(problem, assignment) {
  const perAisle = new Map()
  for (const vehicle of problem.vehicles) {
    const aisle = problem.aisle[assignment[vehicle]]
    perAisle.set(aisle, (perAisle.get(aisle) ?? 0) + 1)
  }
  return [...perAisle.values()].reduce(
    (total, count) => total + (count * (count - 1)) / 2,
    0
  )
}

export function totalDistance(problem, assignment) {
  return problem.vehicles.reduce(
    (total, vehicle) => total + problem.distance[vehicle][assignment[vehicle]],
    0
  )
}

export function assignmentCost(problem, assignment) {
  return (
    totalDistance(problem, assignment) +
    problem.jamPenalty * countJams(problem, assignment)
  )
}

function assignNearestFirst(problem) {
  const taken = new Set()
  const assignment = {}
  for (const vehicle of problem.vehicles) {
    const [nearest] = problem.slots
      .filter((slot) => !taken.has(slot))
      .sort(
        (a, b) => problem.distance[vehicle][a] - problem.distance[vehicle][b]
      )
    taken.add(nearest)
    assignment[vehicle] = nearest
  }
  return assignment
}

function climb(problem) {
  let current = assignNearestFirst(problem)
  let cost = assignmentCost(problem, current)
  const history = [{ assignment: current, cost }]
  let evaluations = 1

  for (;;) {
    let best = current
    let bestCost = cost
    const taken = new Set(Object.values(current))
    for (const vehicle of problem.vehicles) {
      for (const slot of problem.slots) {
        if (taken.has(slot)) continue
        const candidate = { ...current, [vehicle]: slot }
        const candidateCost = assignmentCost(problem, candidate)
        evaluations += 1
        if (candidateCost < bestCost) {
          best = candidate
          bestCost = candidateCost
        }
      }
    }
    if (best === current) return { history, evaluations }
    current = best
    cost = bestCost
    history.push({ assignment: current, cost })
  }
}

function anneal(problem) {
  const random = createRandom(problem.seed)
  const pick = (items) => items[Math.floor(random() * items.length)]
  let current = assignNearestFirst(problem)
  let cost = assignmentCost(problem, current)
  let best = { assignment: current, cost }
  const history = [best]
  let temperature = problem.startTemperature

  for (let iteration = 0; iteration < problem.iterations; iteration++) {
    const taken = new Set(Object.values(current))
    const candidate = {
      ...current,
      [pick(problem.vehicles)]: pick(
        problem.slots.filter((slot) => !taken.has(slot))
      ),
    }
    const candidateCost = assignmentCost(problem, candidate)
    const change = candidateCost - cost
    if (change <= 0 || random() < Math.exp(-change / temperature)) {
      current = candidate
      cost = candidateCost
      history.push({ assignment: current, cost })
      if (cost < best.cost) best = { assignment: current, cost }
    }
    temperature *= problem.cooling
  }

  if (cost !== best.cost) history.push(best)
  return { history, evaluations: problem.iterations + 1 }
}

export function searchAssignment(algorithm, problem) {
  return algorithm === "hill-climbing" ? climb(problem) : anneal(problem)
}
