import { searchAssignment } from "@/solver/demo/assignment-search"
import { searchConstraints } from "@/solver/demo/constraint-search"
import { searchGame } from "@/solver/demo/game-search"
import { searchOnline } from "@/solver/demo/online-search"
import { searchPath } from "@/solver/demo/path-search"

const TIMING_TARGET_MS = 4
const MAX_TIMING_REPEATS = 256

const RUNNERS = {
  path: (algorithm, problem) => searchPath(algorithm, problem),
  assignment: (algorithm, problem) => searchAssignment(algorithm, problem),
  constraint: (algorithm, problem) => searchConstraints(algorithm, problem),
  online: (algorithm, problem) => searchOnline(algorithm, problem),
  game: (algorithm, problem) => searchGame(algorithm, problem),
}

export function solveInBrowser(kind, algorithm, problem) {
  const run = RUNNERS[kind]
  const result = run(algorithm, problem)
  let repeats = 1
  for (;;) {
    const startedAt = performance.now()
    for (let count = 0; count < repeats; count++) run(algorithm, problem)
    const elapsed = performance.now() - startedAt
    if (elapsed >= TIMING_TARGET_MS || repeats >= MAX_TIMING_REPEATS) {
      return { ...result, computeMs: elapsed / repeats }
    }
    repeats *= 2
  }
}
