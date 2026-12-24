import { isGoalLost, retargetOnline } from "@/simulation/problems"

export async function runOnline(firstProblem, context, algorithm, solver) {
  const goalIncidents = context.setup.incidents
    .filter(({ kind }) => kind === "slot-taken" || kind === "gate-closed")
    .sort((a, b) => a.at - b.at)
  const steps = []
  const seen = []
  let problem = firstProblem
  let computeMs = 0
  let goalChange = null
  let carried = []

  for (;;) {
    const elapsed = steps.length
    const result = await solver.solve("online", algorithm, problem)
    computeMs =
      computeMs === null || result.computeMs === null
        ? null
        : computeMs + result.computeMs
    const { goal } = problem
    const lastStep = elapsed + result.steps.length - 1
    const loss = goalIncidents.find(
      (incident) =>
        incident.at > elapsed &&
        incident.at < lastStep &&
        isGoalLost(context, goal, incident)
    )
    const kept = loss ? result.steps.slice(0, loss.at - elapsed) : result.steps
    kept.forEach((step, index) => {
      const isFirst = index === 0
      steps.push({
        ...step,
        discovered: isFirst
          ? [...carried, ...step.discovered]
          : step.discovered,
        goal,
        goalChange: isFirst ? goalChange : null,
      })
      seen.push(...step.discovered)
    })
    if (!loss) {
      const isFlexible =
        context.setup.goal.kind === "nearest-slot" ||
        context.setup.goal.kind === "nearest-exit"
      const lastPlan = result.steps[result.steps.length - 1].plan
      const isCutOff = !result.reached && lastPlan.length < 2
      const node = result.steps[result.steps.length - 1].node
      const other =
        isFlexible && isCutOff
          ? retargetOnline(context, problem, {
              node,
              seen,
              elapsed: result.steps.length,
              now: lastStep,
            })
          : null
      if (!other) return { steps, reached: result.reached, computeMs }
      steps.pop()
      carried = result.steps[result.steps.length - 1].discovered
      goalChange = { incident: null, previousGoal: goal, goal: other.goal }
      problem = other
      continue
    }

    const { node, discovered } = result.steps[loss.at - elapsed]
    seen.push(...discovered)
    carried = discovered
    const next = retargetOnline(context, problem, {
      node,
      seen,
      elapsed: loss.at - elapsed,
      now: loss.at,
    })
    goalChange = {
      incident: loss,
      previousGoal: goal,
      goal: next?.goal ?? null,
    }
    if (!next) {
      steps.push({
        node,
        discovered,
        expanded: [],
        plan: [node],
        goal,
        goalChange,
      })
      return { steps, reached: false, computeMs }
    }
    problem = next
  }
}
