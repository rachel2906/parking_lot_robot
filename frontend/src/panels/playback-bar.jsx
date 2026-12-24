import { Pause, Play, RotateCcw, StepBack, StepForward } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { ChoiceRow } from "@/panels/choice-row"

const SPEEDS = ["0.5", "1", "2", "5"]

export function PlaybackBar({
  playback,
  speed,
  narration,
  hoverText,
  onSpeedChange,
}) {
  const { index, lastIndex, isPlaying, isFinished, isReady } = playback
  return (
    <section
      aria-label="Điều khiển mô phỏng"
      className="relative z-10 grid gap-1.5 rounded-lg bg-background px-3 py-2"
    >
      <div className="flex min-h-5 items-baseline justify-between gap-4 text-sm">
        <p className="truncate font-semibold">{narration}</p>
        <p className="shrink-0 text-[13px] text-muted-foreground max-md:hidden">
          {hoverText}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <div className="flex items-center gap-1">
          <Button
            className="w-27 bg-asphalt-deep font-bold text-white hover:bg-asphalt"
            disabled={!isReady}
            onClick={isPlaying ? playback.pause : playback.play}
          >
            {isPlaying ? <Pause /> : isFinished ? <RotateCcw /> : <Play />}
            {isPlaying
              ? "Pause"
              : isFinished
                ? "Chạy lại"
                : index > 0
                  ? "Tiếp tục"
                  : "Start"}
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Lùi một bước"
            title="Lùi một bước"
            disabled={!isReady || index === 0}
            onClick={playback.stepBackward}
          >
            <StepBack />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Tiến một bước"
            title="Tiến một bước"
            disabled={!isReady || isFinished}
            onClick={playback.stepForward}
          >
            <StepForward />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Reset"
            title="Reset: về lúc chưa chạy"
            disabled={!isReady || (index === 0 && lastIndex === 0)}
            onClick={playback.restart}
          >
            <RotateCcw />
          </Button>
        </div>
        <Slider
          className="min-w-24 flex-1"
          max={Math.max(lastIndex, 1)}
          value={[index]}
          onValueChange={([value]) => playback.seek(value)}
          aria-label="Bước mô phỏng"
        />
        <span className="min-w-12 text-right text-[13px] font-semibold tabular-nums">
          {index}/{lastIndex}
        </span>
        <div className="w-40">
          <ChoiceRow
            label="Tốc độ"
            value={String(speed)}
            choices={SPEEDS.map((value) => ({ value, label: `${value}x` }))}
            onChange={(value) => onSpeedChange(Number(value))}
          />
        </div>
      </div>
    </section>
  )
}
