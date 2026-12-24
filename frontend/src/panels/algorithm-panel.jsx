import {
  CircleCheck,
  LoaderCircle,
  ChartColumn,
  TriangleAlert,
} from "lucide-react"

import { findFunction } from "@/algorithms/catalog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { EventLog } from "@/panels/event-log"
import { EmptyNote, Term } from "@/panels/fields"
import { PanelTabs } from "@/panels/panel-tabs"
import {
  CostCurve,
  MoveScores,
  StatGrid,
  VehicleBoard,
} from "@/panels/result-details"
import { SettingsFields } from "@/panels/settings-fields"
import { formatMs } from "@/simulation/frame"

export function AlgorithmList({
  algorithms,
  algorithm,
  remoteAlgorithms,
  onChange,
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Thuật toán"
      className="grid grid-cols-1 gap-1"
    >
      {algorithms.map(({ id, name, trait }) => {
        const isChosen = id === algorithm
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={isChosen}
            onClick={() => onChange(id)}
            className={cn(
              "flex items-baseline justify-between gap-2 rounded-md px-2.5 py-1.5 text-left leading-tight transition-colors",
              isChosen ? "bg-taxi" : "bg-muted hover:bg-taxi-wash"
            )}
          >
            <span>
              <span className="block text-[15px] font-bold">{name}</span>
              <span className="block text-[13px]">{trait}</span>
            </span>
            {remoteAlgorithms.includes(id) && (
              <span className="shrink-0 rounded-sm bg-sign px-1.5 py-0.5 text-xs font-bold text-white">
                Python
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function Notice({ problem }) {
  return (
    <div role="alert" className="rounded-md bg-stop p-2.5 text-white">
      <p className="flex gap-2 leading-snug font-bold">
        <TriangleAlert className="mt-0.5 size-4.5 shrink-0" />
        {problem.message}
      </p>
      {problem.advice && (
        <p className="mt-1 text-[13px] leading-snug">{problem.advice}</p>
      )}
    </div>
  )
}

function Verdict({ outcome }) {
  const Icon = outcome.isSuccess ? CircleCheck : TriangleAlert
  return (
    <div
      role="status"
      className={cn(
        "rounded-md p-2.5 text-white",
        outcome.isSuccess ? "bg-go" : "bg-stop"
      )}
    >
      <p className="flex gap-2 leading-snug font-bold">
        <Icon className="mt-0.5 size-5 shrink-0" />
        {outcome.headline}
      </p>
      {outcome.advice && (
        <p className="mt-1 text-[13px] leading-snug">{outcome.advice}</p>
      )}
    </div>
  )
}

function RunState({ simulation }) {
  const { playback, outcome } = simulation
  if (!outcome) return null
  if (playback.isFinished) return <Verdict outcome={outcome} />
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-md bg-secondary p-2.5 font-bold"
    >
      <LoaderCircle
        className={cn("size-5", playback.isPlaying && "animate-spin")}
      />
      {playback.isPlaying
        ? "Đang mô phỏng"
        : playback.index === 0
          ? "Chưa chạy"
          : "Đang tạm dừng"}
    </p>
  )
}

export function FunctionGuide({ lotFunction }) {
  const rows = [
    ["Mục đích", lotFunction.summary],
    ["Đầu vào", lotFunction.input],
    ["Quy tắc", lotFunction.rule],
    ["Kết quả", lotFunction.output],
  ]
  return (
    <details open className="rounded-md bg-secondary px-2.5 py-2 text-[13px]">
      <summary className="cursor-pointer font-semibold">
        {lotFunction.group}
      </summary>
      <dl className="mt-2 grid gap-1.5 leading-snug">
        {rows.map(([label, text]) => (
          <div key={label}>
            <dt className="font-semibold">{label}</dt>
            <dd className="text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

export function ResultView({ simulation, onCompare }) {
  const { outcome, failure, frame, functionId } = simulation
  if (failure) return <Notice problem={failure} />
  if (!outcome || !frame) return <EmptyNote>Đang tính kết quả.</EmptyNote>
  return (
    <div className="grid grid-cols-1 gap-3.5">
      <RunState simulation={simulation} />
      <StatGrid stats={frame.stats} />
      <p className="flex items-baseline justify-between border-y py-2 text-[13px]">
        <Term id="time">Thời gian thực thi</Term>
        <strong className="text-base tabular-nums">
          {formatMs(outcome.computeMs)}
        </strong>
      </p>
      {outcome.costHistory && frame.costUpTo !== null && (
        <CostCurve history={outcome.costHistory} upTo={frame.costUpTo} />
      )}
      {frame.vehicles && <VehicleBoard vehicles={frame.vehicles} />}
      {frame.scores && <MoveScores scores={frame.scores} />}
      {functionId === "adapt" && <EventLog events={frame.events} unit="bước" />}
      <Button variant="outline" size="sm" onClick={onCompare}>
        <ChartColumn />
        So sánh với thuật toán khác
      </Button>
    </div>
  )
}

export function AlgorithmSetup({ simulation, remoteAlgorithms }) {
  const { functionId, algorithm, settings, failure } = simulation
  if (!functionId) return null
  const lotFunction = findFunction(functionId)
  return (
    <div className="grid grid-cols-1 gap-3">
      {failure && <Notice problem={failure} />}
      <AlgorithmList
        algorithms={lotFunction.algorithms}
        algorithm={algorithm}
        remoteAlgorithms={remoteAlgorithms}
        onChange={simulation.chooseAlgorithm}
      />
      <SettingsFields
        functionId={functionId}
        algorithm={algorithm}
        settings={settings}
        onChange={simulation.changeSettings}
      />
      <FunctionGuide lotFunction={lotFunction} />
    </div>
  )
}

export function AlgorithmPanel({
  simulation,
  remoteAlgorithms,
  tab,
  onTabChange,
  onCompare,
}) {
  return (
    <PanelTabs
      label="Thuật toán và kết quả"
      value={tab}
      onChange={onTabChange}
      tabs={[
        {
          value: "algorithm",
          label: "Thuật toán",
          content: (
            <AlgorithmSetup
              simulation={simulation}
              remoteAlgorithms={remoteAlgorithms}
            />
          ),
        },
        {
          value: "result",
          label: "Kết quả",
          content: <ResultView simulation={simulation} onCompare={onCompare} />,
        },
      ]}
    />
  )
}
