import { buildAssignmentOutcome } from "@/simulation/assignment-frames"
import { buildConstraintOutcome } from "@/simulation/constraint-frames"

import { buildGameOutcome } from "@/simulation/game-frames"
import { buildOnlineOutcome } from "@/simulation/online-frames"
import { runOnline } from "@/simulation/online-run"
import { buildPathOutcome } from "@/simulation/path-frames"

export async function simulate(plan, algorithm, solver) {
  switch (plan.kind) {
    case "path":
      return buildPathOutcome(
        plan.problem,
        plan.lot,
        await solver.solve("path", algorithm, plan.problem)
      )
    case "assignment":
      return buildAssignmentOutcome(
        plan.problem,
        plan.context,
        await solver.solve("assignment", algorithm, plan.problem)
      )
    case "constraint":
      return buildConstraintOutcome(
        plan.problem,
        plan.context,
        await solver.solve("constraint", algorithm, plan.problem)
      )
    case "online":
      return buildOnlineOutcome(
        plan.problem,
        plan.context,
        await runOnline(plan.problem, plan.context, algorithm, solver)
      )
    case "game":
      return buildGameOutcome(
        plan.problem,
        plan.context,
        await solver.solve("game", algorithm, plan.problem)
      )
  }
}
