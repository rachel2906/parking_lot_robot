function createConflictCheck(problem) {
  const keys = new Set(
    problem.conflicts.flatMap(([a, slotA, b, slotB]) => [
      [a, slotA, b, slotB].join("|"),
      [b, slotB, a, slotA].join("|"),
    ])
  )
  return (a, slotA, b, slotB) =>
    slotA === slotB || keys.has([a, slotA, b, slotB].join("|"))
}

export function searchConstraints(algorithm, problem) {
  const isConflict = createConflictCheck(problem)
  const usesLookahead = algorithm === "forward-checking"
  const events = []
  const assignment = {}

  function chooseVariable(domains) {
    const open = problem.variables.filter((vehicle) => !assignment[vehicle])
    if (!usesLookahead || open.length === 0) return open[0]
    return open.reduce((best, vehicle) =>
      domains[vehicle].length < domains[best].length ? vehicle : best
    )
  }

  function prune(vehicle, slot, domains) {
    const next = { ...domains }
    for (const other of problem.variables) {
      if (other === vehicle || assignment[other]) continue
      next[other] = domains[other].filter((candidate) => {
        const isRemoved = isConflict(vehicle, slot, other, candidate)
        if (isRemoved) {
          events.push({ kind: "prune", vehicle: other, slot: candidate })
        }
        return !isRemoved
      })
      if (next[other].length === 0) return null
    }
    return next
  }

  function assignNext(domains) {
    const vehicle = chooseVariable(domains)
    if (!vehicle) return true
    for (const slot of domains[vehicle]) {
      const violated = Object.entries(assignment).some(([other, otherSlot]) =>
        isConflict(vehicle, slot, other, otherSlot)
      )
      if (violated) {
        events.push({ kind: "reject", vehicle, slot })
        continue
      }
      assignment[vehicle] = slot
      events.push({ kind: "assign", vehicle, slot })
      const nextDomains = usesLookahead
        ? prune(vehicle, slot, domains)
        : domains
      if (nextDomains && assignNext(nextDomains)) return true
      delete assignment[vehicle]
      events.push({ kind: "backtrack", vehicle, slot })
    }
    return false
  }

  const isSolved = assignNext(problem.domains)
  return { events, assignment: isSolved ? assignment : null }
}
