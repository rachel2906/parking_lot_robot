const DEADLOCK_PENALTY = 50
const MAX_TURNS = 120
const MOVES = ["advance", "wait"]

export function searchGame(algorithm, problem) {
  const { robotRoute, rivalRoute, depth } = problem
  const narrow = new Set(problem.narrow)
  const robotEnd = robotRoute.length - 1
  const rivalEnd = rivalRoute.length - 1
  const usesPruning = algorithm === "alpha-beta"

  function isSharedNarrow({ robot, rival }) {
    return (
      robot < robotEnd &&
      rival < rivalEnd &&
      narrow.has(robotRoute[robot]) &&
      narrow.has(rivalRoute[rival])
    )
  }

  function evaluate(position) {
    if (isSharedNarrow(position)) return -DEADLOCK_PENALTY
    return rivalEnd - position.rival - (robotEnd - position.robot)
  }

  function canAdvance(position, side) {
    const isRobot = side === "robot"
    const next = isRobot ? position.robot + 1 : position.rival + 1
    if (next > (isRobot ? robotEnd : rivalEnd)) return false
    const nextNode = isRobot ? robotRoute[next] : rivalRoute[next]
    const otherNode = isRobot
      ? rivalRoute[position.rival]
      : robotRoute[position.robot]
    return nextNode !== otherNode
  }

  function moveRobot(position, move) {
    return move === "advance"
      ? { ...position, robot: position.robot + 1 }
      : position
  }

  function moveRival(position, move) {
    return move === "advance"
      ? { ...position, rival: position.rival + 1 }
      : position
  }

  function decide(position) {
    let nodes = 0
    let pruned = 0

    function search(current, isRobotTurn, remaining, alpha, beta) {
      nodes += 1
      if (isSharedNarrow(current)) return -DEADLOCK_PENALTY
      const isOver = current.robot === robotEnd || current.rival === rivalEnd
      if (remaining === 0 || isOver) return evaluate(current)

      const side = isRobotTurn ? "robot" : "rival"
      let best = isRobotTurn ? -Infinity : Infinity
      let low = alpha
      let high = beta
      for (const move of MOVES) {
        if (move === "advance" && !canAdvance(current, side)) continue
        const next = isRobotTurn
          ? moveRobot(current, move)
          : moveRival(current, move)
        const value = search(next, !isRobotTurn, remaining - 1, low, high)
        if (isRobotTurn) {
          best = Math.max(best, value)
          low = Math.max(low, value)
        } else {
          best = Math.min(best, value)
          high = Math.min(high, value)
        }
        if (usesPruning && low >= high) {
          pruned += 1
          break
        }
      }
      return best
    }

    const scores = {}
    for (const move of MOVES) {
      if (move === "advance" && !canAdvance(position, "robot")) continue
      scores[move] = search(
        moveRobot(position, move),
        false,
        depth - 1,
        -Infinity,
        Infinity
      )
    }
    const robotMove =
      (scores.advance ?? -Infinity) >= (scores.wait ?? -Infinity) &&
      scores.advance !== undefined
        ? "advance"
        : "wait"
    return { robotMove, scores, nodes, pruned }
  }

  const turns = []
  let position = { robot: 0, rival: 0 }

  while (
    (position.robot < robotEnd || position.rival < rivalEnd) &&
    turns.length < MAX_TURNS
  ) {
    const decision =
      position.robot < robotEnd
        ? decide(position)
        : { robotMove: "wait", scores: {}, nodes: 0, pruned: 0 }
    const afterRobot = moveRobot(position, decision.robotMove)
    const rivalMove = canAdvance(afterRobot, "rival") ? "advance" : "wait"
    position = moveRival(afterRobot, rivalMove)
    turns.push({ ...decision, rivalMove })
  }

  return { turns }
}
