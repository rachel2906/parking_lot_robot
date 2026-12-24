import { findResultError } from "@/solver/check-result"

import { solveInBrowser } from "@/solver/demo"

export function createSolver(baseUrl) {
  let remoteAlgorithms = null

  async function fetchRemoteAlgorithms() {
    if (!baseUrl) return []
    try {
      const response = await fetch(`${baseUrl}/algorithms`)
      return response.ok ? await response.json() : []
    } catch {
      return []
    }
  }

  function listRemoteAlgorithms() {
    remoteAlgorithms ??= fetchRemoteAlgorithms()
    return remoteAlgorithms
  }

  return {
    listRemoteAlgorithms,
    async solve(kind, algorithm, problem) {
      const remote = await listRemoteAlgorithms()
      if (!remote.includes(algorithm)) {
        return solveInBrowser(kind, algorithm, problem)
      }
      const response = await fetch(`${baseUrl}/solve/${algorithm}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(problem),
      })
      if (!response.ok) {
        throw new Error(`Python trả về lỗi ${response.status}`)
      }
      const result = await response.json()
      const error = findResultError(kind, problem, result)
      if (error) throw new Error(`Kết quả từ Python chưa đúng: ${error}`)
      return { ...result, computeMs: result.computeMs ?? null }
    },
  }
}

export const solver = createSolver(import.meta.env.VITE_API_URL)
