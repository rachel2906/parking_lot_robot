import { afterEach, describe, expect, it, vi } from "vitest"

import { buildGraph } from "@/lot/graph"
import { lotOf, nodeId } from "@/lot/layout"
import { DEFAULT_MAP } from "@/lot/map-builder"
import { findResultError } from "@/solver/check-result"

import { searchGame } from "@/solver/demo/game-search"
import { searchOnline } from "@/solver/demo/online-search"
import { searchPath } from "@/solver/demo/path-search"
import { createSolver } from "@/solver/solver"

const LOT = lotOf(DEFAULT_MAP)

function problemTo(slotId, start) {
  const slot = LOT.findSlot(slotId)
  return {
    kind: "path",
    graph: buildGraph(LOT, {
      blocked: new Set(),
      narrowCost: 3,
      enterableSlots: [slot],
    }),
    start,
    goals: [nodeId(slot.mouth)],
    heuristic: "manhattan",
    heuristicWeight: 1,
  }
}

describe("path search", () => {
  it.each(LOT.slots.map(({ id }) => id))(
    "A* matches UCS cost to %s",
    (slotId) => {
      for (const start of ["0,1", "0,15"]) {
        const problem = problemTo(slotId, start)
        const best = searchPath("ucs", problem).cost
        expect(best).not.toBeNull()
        expect(searchPath("a-star", problem).cost).toBe(best)
      }
    }
  )

  it.each(["manhattan", "euclidean", "chebyshev"])(
    "A* stays optimal with the %s heuristic",
    (heuristic) => {
      for (const { id } of LOT.slots) {
        const problem = { ...problemTo(id, "0,15"), heuristic }
        expect(searchPath("a-star", problem).cost).toBe(
          searchPath("ucs", problem).cost
        )
      }
    }
  )

  it("A* with weight 0 expands as many cells as UCS", () => {
    const problem = { ...problemTo("P42", "0,15"), heuristicWeight: 0 }
    expect(searchPath("a-star", problem).cost).toBe(
      searchPath("ucs", problem).cost
    )
    expect(searchPath("a-star", problem).steps.length).toBeGreaterThan(
      searchPath("a-star", { ...problem, heuristicWeight: 1 }).steps.length
    )
  })

  it("BFS finds the fewest steps but not always the lowest cost", () => {
    const problem = problemTo("P42", "0,15")
    const bfs = searchPath("bfs", problem)
    const ucs = searchPath("ucs", problem)
    expect(bfs.path.length).toBeLessThanOrEqual(ucs.path.length)
    expect(bfs.cost).toBeGreaterThan(ucs.cost)
  })
})

describe("online search", () => {
  it.each(["d-star-lite", "replan-a-star"])(
    "%s follows the best route when nothing is hidden",
    (algorithm) => {
      const problem = problemTo("P51", "0,1")
      const [goal] = problem.goals
      const { steps, reached } = searchOnline(algorithm, {
        ...problem,
        kind: "online",
        goal,
        hiddenObstacles: [],
        appearsAt: {},
        sensorRadius: 3,
      })
      expect(reached).toBe(true)
      expect(steps.length - 1).toBe(searchPath("ucs", problem).cost)
    }
  )
})

describe("game search", () => {
  const problem = {
    kind: "game",
    robotRoute: ["0,0", "1,0", "2,0", "3,0", "3,1"],
    rivalRoute: ["4,0", "3,0", "2,0", "1,0", "1,1"],
    narrow: ["1,0", "2,0", "3,0"],
    depth: 6,
  }

  it("Alpha-Beta picks the same moves as Minimax with fewer nodes", () => {
    const minimax = searchGame("minimax", problem).turns
    const alphaBeta = searchGame("alpha-beta", problem).turns
    const moves = (turns) =>
      turns.map(({ robotMove, rivalMove }) => [robotMove, rivalMove])
    const nodes = (turns) =>
      turns.reduce((total, turn) => total + turn.nodes, 0)
    expect(moves(alphaBeta)).toEqual(moves(minimax))
    expect(nodes(alphaBeta)).toBeLessThan(nodes(minimax))
  })
})

describe("result checks", () => {
  const problem = problemTo("P14", "0,1")

  it("accepts a correct path", () => {
    expect(
      findResultError("path", problem, searchPath("bfs", problem))
    ).toBeNull()
  })

  it("rejects a path that jumps over cells", () => {
    const result = searchPath("bfs", problem)
    const path = [result.path[0], result.path[result.path.length - 1]]
    expect(findResultError("path", problem, { ...result, path })).toContain(
      "không có lối đi"
    )
  })
})

describe("python backend", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("uses Python only for algorithms it lists", async () => {
    const problem = problemTo("P14", "0,1")
    const fetchMock = vi.fn(async (url) =>
      url.endsWith("/algorithms")
        ? Response.json(["bfs"])
        : Response.json(searchPath("bfs", problem))
    )
    vi.stubGlobal("fetch", fetchMock)
    const solver = createSolver("http://python")
    await solver.solve("path", "bfs", problem)
    await solver.solve("path", "ucs", problem)
    const urls = fetchMock.mock.calls.map(([url]) => url)
    expect(urls).toEqual([
      "http://python/algorithms",
      "http://python/solve/bfs",
    ])
  })
})
