import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { followSetup } from "@/robots/commands"
import { FLEET_TICK_MS, toFleetFrame } from "@/robots/fleet-frame"
import { createFleet } from "@/robots/state"
import { stepFleet } from "@/robots/step"

const MAX_REPLAY_TICKS = 600

function startRun(setup, options, resume = null) {
  const states = [createFleet(setup, options)]
  const wanted = Math.min(resume?.index ?? 0, MAX_REPLAY_TICKS)
  while (states.length <= wanted && !states[states.length - 1].isSettled) {
    states.push(stepFleet(states[states.length - 1]))
  }
  return {
    setup,
    options,
    states,
    index: states.length - 1,
    isPlaying: resume?.isPlaying ?? false,
    computeMs: 0,
  }
}

function hasSameTeam(before, after) {
  return (
    before.map === after.map &&
    before.robots === after.robots &&
    before.tasks === after.tasks
  )
}

function syncRun(run, setup, options, resume) {
  if (run.setup === setup && run.options === options) return run
  const current = run.states[run.index]
  const isLive = current.tick > 0
  if (!isLive || resume || !hasSameTeam(run.setup, setup)) {
    return startRun(setup, options, resume)
  }
  const followed =
    run.setup === setup ? current : followSetup(current, run.setup, setup)
  if (!followed) return startRun(setup, options)
  return {
    ...run,
    setup,
    options,
    states: [...run.states.slice(0, run.index), { ...followed, options }],
  }
}

function advance(run) {
  if (run.index < run.states.length - 1) {
    return { ...run, index: run.index + 1 }
  }
  const current = run.states[run.index]
  const startedAt = performance.now()
  const next = stepFleet(current)
  if (next === current) return { ...run, isPlaying: false }
  return {
    ...run,
    states: [...run.states, next],
    index: run.index + 1,
    computeMs: run.computeMs + performance.now() - startedAt,
  }
}

export function useRobotFleet(
  setup,
  options,
  speed,
  resume,
  isActive,
  onFinish
) {
  const [stored, setRun] = useState(() => startRun(setup, options))
  const finishRef = useRef(onFinish)
  const run = useMemo(
    () => (isActive ? syncRun(stored, setup, options, resume) : stored),
    [stored, setup, options, resume, isActive]
  )
  const { index, states } = run
  const state = states[index]
  const isAtEnd = index === states.length - 1 && state.isSettled
  const isPlaying = isActive && run.isPlaying && !isAtEnd
  const frameDuration = FLEET_TICK_MS / speed

  useEffect(() => {
    finishRef.current = onFinish
  }, [onFinish])

  useEffect(() => {
    if (!isPlaying) return
    const timer = setTimeout(() => {
      const next = advance(run)
      const latest = next.states[next.index]
      const isDone = latest.isSettled
      setRun(isDone ? { ...next, isPlaying: false } : next)
      if (isDone) finishRef.current(latest, next.computeMs)
    }, frameDuration)
    return () => clearTimeout(timer)
  }, [isPlaying, run, frameDuration])

  const command = useCallback(
    (apply) => {
      const result = apply(run.states[run.index])
      if (result.refusal !== null) return result.refusal
      setRun({
        ...run,
        states: [...run.states.slice(0, run.index), result.state],
      })
      return null
    },
    [run]
  )

  const playback = {
    index,
    lastIndex: states.length - 1,
    isPlaying,
    isFinished: isAtEnd,
    isReady: true,
    frameDuration,
    play: () =>
      setRun(
        isAtEnd
          ? { ...startRun(setup, options), isPlaying: true }
          : { ...run, isPlaying: true }
      ),
    pause: () => setRun({ ...run, isPlaying: false }),
    stepForward: () => setRun({ ...advance(run), isPlaying: false }),
    stepBackward: () =>
      setRun({ ...run, index: Math.max(index - 1, 0), isPlaying: false }),
    restart: () => setRun(startRun(setup, options)),
    seek: (target) =>
      setRun({
        ...run,
        index: Math.min(Math.max(target, 0), states.length - 1),
        isPlaying: false,
      }),
  }

  const frame = useMemo(() => toFleetFrame(state), [state])
  return {
    state,
    frame,
    playback,
    command,
    computeMs: run.computeMs,
    isLive: state.tick > 0,
  }
}
