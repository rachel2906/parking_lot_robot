import { useCallback, useEffect, useMemo, useReducer, useState } from "react"

import { findFunction } from "@/algorithms/catalog"
import { DEFAULT_SETTINGS } from "@/algorithms/settings"
import { createSetup, findScenario } from "@/lot/scenarios"

import { usePlayback } from "@/simulation/playback"
import { createPreset, withSurprise } from "@/simulation/preset"
import { createPlan, SetupIssue } from "@/simulation/problems"
import { simulate } from "@/simulation/simulate"
import { solver } from "@/solver/solver"

const MAX_UNDO = 60

export function functionOf(view, robotMode) {
  if (view !== "robots") return view
  return robotMode === "duel" ? "negotiate" : null
}

function presetFor(functionId, scenarioId) {
  return functionId
    ? createPreset(functionId, scenarioId)
    : createSetup(findScenario(scenarioId), "scan")
}

function openScenario(functionId, scenarioId) {
  const setup = presetFor(functionId, scenarioId)
  return {
    setup,
    base: setup,
    scenarioId,
    title: findScenario(scenarioId).name,
  }
}

function adjust(functionId, setup) {
  return withSurprise(functionId ?? "scan", setup)
}

function reducer(state, action) {
  const { document } = state
  const functionId = functionOf(state.view, state.robotMode)
  const remember = () => [...state.past, document].slice(-MAX_UNDO)

  switch (action.type) {
    case "view": {
      const next = functionOf(action.view, action.robotMode)
      const isEdited = document.setup !== document.base
      const algorithm = next
        ? findFunction(next).algorithms[0].id
        : state.algorithm
      const base = { ...state, ...action, algorithm, resume: null }
      if (!isEdited && document.scenarioId) {
        return {
          ...base,
          document: openScenario(next, document.scenarioId),
          past: [],
          future: [],
        }
      }
      const setup = adjust(next, document.setup)
      return {
        ...base,
        document: isEdited
          ? { ...document, setup }
          : { ...document, setup, base: setup },
      }
    }
    case "scenario":
      return {
        ...state,
        document: openScenario(functionId, action.scenarioId),
        past: remember(),
        future: [],
        resume: null,
      }
    case "algorithm":
      return { ...state, algorithm: action.algorithm, resume: null }
    case "settings":
      return {
        ...state,
        settings: { ...state.settings, ...action.change },
        resume: null,
      }
    case "fleet-choices":
      return {
        ...state,
        fleetChoices: { ...state.fleetChoices, ...action.change },
      }
    case "edit": {
      const setup = action.update(document.setup)
      if (setup === document.setup) return state
      return {
        ...state,
        document: { ...document, setup },
        past: action.isContinuation ? state.past : remember(),
        future: [],
        resume: action.resume,
      }
    }
    case "replace": {
      const setup = adjust(functionId, action.setup)
      return {
        ...state,
        document: { setup, base: setup, scenarioId: null, title: action.title },
        past: remember(),
        future: [],
        resume: null,
      }
    }
    case "undo": {
      const previous = state.past.at(-1)
      return previous
        ? {
            ...state,
            document: previous,
            past: state.past.slice(0, -1),
            future: [document, ...state.future],
            resume: null,
          }
        : state
    }
    case "redo": {
      const [next, ...future] = state.future
      return next
        ? { ...state, document: next, past: remember(), future, resume: null }
        : state
    }
    case "reset":
      return document.setup === document.base
        ? state
        : {
            ...state,
            document: { ...document, setup: document.base },
            past: remember(),
            future: [],
            resume: null,
          }
    case "restore": {
      const { setup, title, scenarioId, ...selection } = action.snapshot
      return {
        ...state,
        ...selection,
        document: { setup, base: setup, scenarioId, title },
        past: [],
        future: [],
        resume: action.resume,
      }
    }
  }
}

function initialSelection() {
  return {
    view: "scan",
    robotMode: "fleet",
    algorithm: "bfs",
    settings: DEFAULT_SETTINGS,
    fleetChoices: { replanner: "d-star-lite", arbitration: "priority" },
    document: openScenario("scan", "open"),
    past: [],
    future: [],
    resume: null,
  }
}

function toPlanState(functionId, setup, settings) {
  if (!functionId) return { plan: null, problem: null }
  try {
    return { plan: createPlan(functionId, setup, settings), problem: null }
  } catch (error) {
    if (error instanceof SetupIssue) {
      return {
        plan: null,
        problem: { message: error.message, advice: error.advice },
      }
    }
    throw error
  }
}

export async function solveAll(plan, algorithms) {
  const entries = await Promise.all(
    algorithms.map(async (id) => {
      try {
        return [id, { outcome: await simulate(plan, id, solver) }]
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Lỗi không xác định"
        return [id, { error: message }]
      }
    })
  )
  return Object.fromEntries(entries)
}

function useOutcomes(functionId, plan, keepsStale) {
  const [results, setResults] = useState(null)

  useEffect(() => {
    if (!plan || !functionId) return
    let isCurrent = true
    const algorithms = findFunction(functionId).algorithms.map(({ id }) => id)
    solveAll(plan, algorithms).then((entries) => {
      if (isCurrent) setResults({ plan, entries })
    })
    return () => {
      isCurrent = false
    }
  }, [functionId, plan])

  const isUsable = results !== null && (results.plan === plan || keepsStale)
  return plan && isUsable ? results.entries : {}
}

export function useLotSimulation(speed, onFinish) {
  const [selection, dispatch] = useReducer(reducer, undefined, initialSelection)
  const { view, robotMode, algorithm, settings, fleetChoices } = selection
  const { document, resume } = selection
  const { setup, base, title, scenarioId } = document
  const functionId = functionOf(view, robotMode)
  const { plan, problem } = useMemo(
    () => toPlanState(functionId, setup, settings),
    [functionId, setup, settings]
  )
  const entries = useOutcomes(functionId, plan, resume !== null)
  const entry = entries[algorithm]
  const outcome = entry && "outcome" in entry ? entry.outcome : null
  const snapshot = useMemo(
    () => ({
      view,
      robotMode,
      algorithm,
      settings,
      fleetChoices,
      title,
      scenarioId,
      setup,
    }),
    [
      view,
      robotMode,
      algorithm,
      settings,
      fleetChoices,
      title,
      scenarioId,
      setup,
    ]
  )
  const playback = usePlayback(outcome, speed, resume, (finished) =>
    onFinish(finished, snapshot)
  )
  const failure =
    problem ??
    (entry && "error" in entry ? { message: entry.error, advice: null } : null)

  return {
    view,
    robotMode,
    functionId,
    algorithm,
    settings,
    fleetChoices,
    resume,
    setup,
    title,
    scenarioId,
    snapshot,
    plan,
    entries,
    outcome,
    failure,
    playback,
    isEdited: setup !== base,
    canUndo: selection.past.length > 0,
    canRedo: selection.future.length > 0,
    frame: outcome?.frames[playback.index] ?? null,
    chooseView: useCallback(
      (next, mode = "fleet") =>
        dispatch({ type: "view", view: next, robotMode: mode }),
      []
    ),
    chooseScenario: useCallback(
      (next) => dispatch({ type: "scenario", scenarioId: next }),
      []
    ),
    chooseAlgorithm: useCallback(
      (next) => dispatch({ type: "algorithm", algorithm: next }),
      []
    ),
    changeSettings: useCallback(
      (change) => dispatch({ type: "settings", change }),
      []
    ),
    changeFleetChoices: useCallback(
      (change) => dispatch({ type: "fleet-choices", change }),
      []
    ),
    edit: useCallback(
      (update, options = {}) =>
        dispatch({
          type: "edit",
          update,
          isContinuation: options.isContinuation ?? false,
          resume: options.resume ?? null,
        }),
      []
    ),
    replaceSetup: useCallback(
      (next, name) => dispatch({ type: "replace", setup: next, title: name }),
      []
    ),
    undo: useCallback(() => dispatch({ type: "undo" }), []),
    redo: useCallback(() => dispatch({ type: "redo" }), []),
    resetSetup: useCallback(() => dispatch({ type: "reset" }), []),
    restore: useCallback(
      (next, resumeAt) =>
        dispatch({ type: "restore", snapshot: next, resume: resumeAt }),
      []
    ),
  }
}
