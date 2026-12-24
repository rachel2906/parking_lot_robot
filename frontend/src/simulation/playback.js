import { useCallback, useEffect, useRef, useState } from "react"

const MIN_FRAME_MS = 16

export function usePlayback(outcome, speed, resume, onFinish) {
  const [playback, setPlayback] = useState({
    outcome: null,
    index: 0,
    isPlaying: false,
  })
  const finishRef = useRef(onFinish)
  const isStale = playback.outcome !== outcome
  const lastIndex = Math.max((outcome?.frames.length ?? 1) - 1, 0)
  const index = Math.min(
    isStale ? (resume?.index ?? 0) : playback.index,
    lastIndex
  )
  const isPlaying =
    outcome !== null &&
    (isStale ? (resume?.isPlaying ?? false) : playback.isPlaying) &&
    index < lastIndex

  useEffect(() => {
    finishRef.current = onFinish
  }, [onFinish])

  const seek = useCallback(
    (target) =>
      setPlayback({
        outcome,
        index: Math.min(Math.max(target, 0), lastIndex),
        isPlaying: false,
      }),
    [outcome, lastIndex]
  )
  const play = useCallback(
    () =>
      setPlayback({
        outcome,
        index: index >= lastIndex ? 0 : index,
        isPlaying: outcome !== null && lastIndex > 0,
      }),
    [outcome, index, lastIndex]
  )
  const pause = useCallback(
    () => setPlayback({ outcome, index, isPlaying: false }),
    [outcome, index]
  )

  const frameDuration = (outcome?.frames[index]?.durationMs ?? 0) / speed

  useEffect(() => {
    if (!isPlaying || !outcome) return
    const stride = Math.max(
      1,
      Math.floor(MIN_FRAME_MS / Math.max(frameDuration, 1))
    )
    const timer = setTimeout(
      () => {
        const target = Math.min(index + stride, lastIndex)
        setPlayback({ outcome, index: target, isPlaying: target < lastIndex })
        if (target === lastIndex) finishRef.current(outcome)
      },
      Math.max(frameDuration, MIN_FRAME_MS)
    )
    return () => clearTimeout(timer)
  }, [isPlaying, outcome, index, lastIndex, frameDuration])

  return {
    index,
    lastIndex,
    isPlaying,
    isFinished: index === lastIndex && lastIndex > 0,
    isReady: lastIndex > 0,
    frameDuration,
    play,
    pause,
    stepForward: () => seek(index + 1),
    stepBackward: () => seek(index - 1),
    restart: () => seek(0),
    seek,
  }
}
