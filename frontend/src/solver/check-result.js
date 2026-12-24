function hasEdge(graph, from, to) {
  return (graph[from] ?? []).some(([neighbor]) => neighbor === to)
}

function findBrokenEdge(graph, nodes) {
  for (let index = 1; index < nodes.length; index++) {
    if (!hasEdge(graph, nodes[index - 1], nodes[index])) {
      return `không có lối đi từ ${nodes[index - 1]} sang ${nodes[index]}`
    }
  }
  return null
}

function checkPath(problem, result) {
  if (result.steps.length === 0) return "steps đang rỗng"
  const stranger = result.steps.find(
    ({ expanded }) => !(expanded in problem.graph)
  )
  if (stranger) return `đã duyệt ô ${stranger.expanded} không có trong graph`
  if (result.path.length === 0) return null
  if (result.path[0] !== problem.start) return "path không bắt đầu từ start"
  if (!problem.goals.includes(result.path[result.path.length - 1])) {
    return "path không kết thúc ở goals"
  }
  return findBrokenEdge(problem.graph, result.path)
}

function checkAssignment(problem, result) {
  if (result.history.length === 0) return "history đang rỗng"
  for (const { assignment } of result.history) {
    const slots = problem.vehicles.map((vehicle) => assignment[vehicle])
    if (slots.some((slot) => !problem.slots.includes(slot))) {
      return "có xe chưa được xếp vào ô trong danh sách slots"
    }
    if (new Set(slots).size !== slots.length) return "hai xe bị xếp cùng một ô"
  }
  return null
}

function checkConstraint(problem, result) {
  const { assignment } = result
  if (!assignment) return null
  const outside = problem.variables.find(
    (vehicle) => !problem.domains[vehicle].includes(assignment[vehicle])
  )
  if (outside) return `${outside} bị gán ô ngoài miền giá trị`
  const slots = Object.values(assignment)
  if (new Set(slots).size !== slots.length) return "hai xe bị gán cùng một ô"
  const broken = problem.conflicts.find(
    ([a, slotA, b, slotB]) => assignment[a] === slotA && assignment[b] === slotB
  )
  return broken ? `${broken[0]} và ${broken[2]} vi phạm conflicts` : null
}

function checkOnline(problem, result) {
  if (result.steps.length === 0) return "steps đang rỗng"
  const nodes = result.steps.map(({ node }) => node)
  if (nodes[0] !== problem.start) return "steps không bắt đầu từ start"
  const crashed = nodes.find(
    (node, index) =>
      problem.hiddenObstacles.includes(node) &&
      (problem.appearsAt[node] ?? 0) < index
  )
  if (crashed) return `robot đi vào vật cản ở ${crashed}`
  if (result.reached && nodes[nodes.length - 1] !== problem.goal) {
    return "reached là true nhưng bước cuối chưa ở goal"
  }
  return findBrokenEdge(problem.graph, nodes)
}

function checkGame(problem, result) {
  let robot = 0
  let rival = 0
  for (const [index, turn] of result.turns.entries()) {
    if (turn.robotMove === "advance") robot += 1
    if (turn.rivalMove === "advance") rival += 1
    if (
      robot >= problem.robotRoute.length ||
      rival >= problem.rivalRoute.length
    ) {
      return `lượt ${index + 1} đi quá cuối đường`
    }
    if (problem.robotRoute[robot] === problem.rivalRoute[rival]) {
      return `lượt ${index + 1} hai robot đâm nhau`
    }
  }
  return null
}

const CHECKS = {
  path: checkPath,
  assignment: checkAssignment,
  constraint: checkConstraint,
  online: checkOnline,
  game: checkGame,
}

export function findResultError(kind, problem, result) {
  return CHECKS[kind](problem, result)
}
