import { CircleCheck, CircleX, RefreshCw } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

import { algorithmName, findFunction } from "@/algorithms/catalog"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { cellOf, lotOf } from "@/lot/layout"

import { Notice } from "@/panels/algorithm-panel"
import { EmptyNote, SelectField, Term } from "@/panels/fields"
import { LotThumbnail } from "@/scene/lot-thumbnail"
import { formatNumber } from "@/simulation/frame"
import { describeNode } from "@/simulation/path-frames"
import { createPlan, SetupIssue } from "@/simulation/problems"
import { solveAll } from "@/simulation/use-lot-simulation"

const TIME = {
  key: "computeMs",
  label: "Thời gian (ms)",
  term: "time",
}

const ROUTE_MEASURES = [
  { key: "explored", label: "Node đã duyệt", term: "explored" },
  { key: "expanded", label: "Node đã mở rộng", term: "expanded" },
  { key: "length", label: "Độ dài đường", term: "length" },
  { key: "cost", label: "Tổng chi phí", term: "cost" },
  TIME,
]

const GROUPS = {
  route: {
    label: "Tìm đường",
    functionId: "guide",
    algorithms: ["bfs", "dfs", "ucs", "greedy", "a-star"],
    measures: ROUTE_MEASURES,
  },
  adapt: {
    label: "Xử lý sự cố",
    functionId: "adapt",
    algorithms: findFunction("adapt").algorithms.map(({ id }) => id),
    measures: ROUTE_MEASURES,
  },
  arrange: {
    label: "Giảm ùn tắc",
    functionId: "arrange",
    algorithms: findFunction("arrange").algorithms.map(({ id }) => id),
    measures: [
      { key: "explored", label: "Phương án đã thử" },
      { key: "expanded", label: "Lần đổi chỗ" },
      { key: "length", label: "Tổng quãng đường" },
      { key: "cost", label: "Tổng chi phí", term: "swarmCost" },
      TIME,
    ],
  },
  allocate: {
    label: "Xếp theo yêu cầu",
    functionId: "allocate",
    algorithms: findFunction("allocate").algorithms.map(({ id }) => id),
    measures: [
      { key: "explored", label: "Lần thử", term: "attempt" },
      { key: "cost", label: "Quay lui", term: "backtrack" },
      { key: "length", label: "Tổng quãng đường" },
      TIME,
    ],
  },
  negotiate: {
    label: "Đấu trí lối hẹp",
    functionId: "negotiate",
    algorithms: findFunction("negotiate").algorithms.map(({ id }) => id),
    measures: [
      { key: "explored", label: "Thế cờ đã xét", term: "position" },
      { key: "expanded", label: "Nhánh đã cắt", term: "cutoff" },
      { key: "length", label: "Số lượt" },
      { key: "cost", label: "Lượt R1 nhường" },
      TIME,
    ],
  },
}

function groupOf(functionId) {
  if (functionId === null || functionId === "scan" || functionId === "guide") {
    return "route"
  }
  return functionId
}

function readMeasure({ outcome }, { key }) {
  if (!outcome) return null
  return key === "computeMs" ? outcome.computeMs : outcome.metrics[key]
}

function digitsOf({ key }) {
  return key === "computeMs" ? 3 : 0
}

function BarChart({ rows, measure }) {
  const values = rows.map((row) => readMeasure(row, measure))
  const highest = Math.max(...values.map((value) => value ?? 0), 0)
  return (
    <figure className="grid content-start gap-1.5">
      <figcaption className="text-[13px] font-semibold">
        {measure.label}
      </figcaption>
      <ul className="grid grid-cols-1 gap-1">
        {rows.map((row, index) => {
          const value = values[index]
          const share = value && highest > 0 ? (value / highest) * 100 : 0
          return (
            <li
              key={row.id}
              className="grid grid-cols-[6.4rem_1fr_3rem] items-center gap-2 text-xs"
              title={`${algorithmName(row.id)}: ${formatNumber(value, digitsOf(measure))}`}
            >
              <span className="truncate font-medium">
                {algorithmName(row.id)}
              </span>
              <span className="h-3 border-l border-input">
                <span
                  className="block h-full rounded-r-[4px] bg-sign"
                  style={{ width: `${share}%` }}
                />
              </span>
              <span className="text-right font-semibold tabular-nums">
                {formatNumber(value, digitsOf(measure))}
              </span>
            </li>
          )
        })}
      </ul>
    </figure>
  )
}

function ResultTable({ rows, measures }) {
  const best = measures.map((measure) => {
    const values = rows.flatMap((row) => readMeasure(row, measure) ?? [])
    return values.length > 1 ? Math.min(...values) : null
  })
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-150 text-sm">
        <thead>
          <tr className="border-b text-left text-[13px]">
            <th className="py-1.5 font-semibold">Thuật toán</th>
            {measures.map(({ key, label, term }) => (
              <th key={key} className="py-1.5 pl-3 text-right font-semibold">
                {term ? <Term id={term}>{label}</Term> : label}
              </th>
            ))}
            <th className="py-1.5 pl-3 font-semibold">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b last:border-0">
              <th scope="row" className="py-1.5 text-left font-bold">
                {algorithmName(row.id)}
              </th>
              {measures.map((measure, index) => {
                const value = readMeasure(row, measure)
                return (
                  <td
                    key={measure.key}
                    className={cn(
                      "py-1.5 pl-3 text-right tabular-nums",
                      value !== null &&
                        value === best[index] &&
                        "font-bold text-go"
                    )}
                  >
                    {formatNumber(value, digitsOf(measure))}
                  </td>
                )
              })}
              <td className="py-1.5 pl-3">
                {row.outcome?.isSuccess ? (
                  <span className="flex items-center gap-1 font-semibold text-go">
                    <CircleCheck className="size-4" />
                    Thành công
                  </span>
                ) : (
                  <span className="flex items-center gap-1 font-semibold text-stop">
                    <CircleX className="size-4" />
                    {row.error ?? "Thất bại"}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function describeConditions(plan, setup, settings) {
  const lot = lotOf(setup.map)
  const map = `${setup.map.name}, ${lot.width} × ${lot.height} ô`
  const cost = `ô lối hẹp tốn ${settings.narrowCost}, ô thường tốn 1`
  if (plan.kind === "path") {
    const { start, goals } = plan.problem
    const goal =
      goals.length > 1
        ? `${goals.length} ô trống, lấy ô gặp đầu tiên`
        : describeNode(lot, goals[0])
    return `${map}. Từ ${describeNode(lot, start)} tới ${goal}. Chi phí: ${cost}.`
  }
  if (plan.kind === "online") {
    const { start, goal, hiddenObstacles } = plan.problem
    return `${map}. Từ ${describeNode(lot, start)} tới ${describeNode(lot, goal)}, ${hiddenObstacles.length} vật cản chưa biết trước. Chi phí: ${cost}.`
  }
  if (plan.kind === "game") return `${map}. Hai robot cùng qua một lối hẹp.`
  const count = plan.context.visitors.length
  return `${map}. ${count} xe, chi phí: ${cost}.`
}

function planFor(functionId, setup, settings) {
  try {
    return { plan: createPlan(functionId, setup, settings), issue: null }
  } catch (error) {
    if (error instanceof SetupIssue) return { plan: null, issue: error }
    throw error
  }
}

function Comparison({ functionId, setup, settings }) {
  const [groupId, setGroupId] = useState(groupOf(functionId))
  const [hidden, setHidden] = useState([])
  const [round, setRound] = useState(0)
  const [results, setResults] = useState(null)
  const group = GROUPS[groupId]
  const { plan, issue } = useMemo(
    () => planFor(group.functionId, setup, settings),
    [group.functionId, setup, settings]
  )
  const key = `${groupId}-${round}`

  useEffect(() => {
    if (!plan) return
    let isCurrent = true
    solveAll(plan, GROUPS[groupId].algorithms).then((entries) => {
      if (isCurrent) setResults({ key, entries })
    })
    return () => {
      isCurrent = false
    }
  }, [plan, groupId, key])

  const isReady = results?.key === key
  const rows = group.algorithms
    .filter((id) => !hidden.includes(id))
    .flatMap((id) => {
      const entry = isReady ? results.entries[id] : undefined
      if (!entry) return []
      return "outcome" in entry
        ? [{ id, outcome: entry.outcome, error: null }]
        : [{ id, outcome: null, error: entry.error }]
    })
  const lot = lotOf(setup.map)
  const showsPaths = plan?.kind === "path" || plan?.kind === "online"

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <SelectField
          label="Bài toán so sánh"
          className="w-44"
          value={groupId}
          options={Object.entries(GROUPS).map(([value, { label }]) => ({
            value,
            label,
          }))}
          onChange={(value) => {
            setGroupId(value)
            setHidden([])
          }}
        />
        {group.algorithms.map((id) => {
          const isShown = !hidden.includes(id)
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isShown}
              onClick={() =>
                setHidden((current) =>
                  isShown
                    ? [...current, id]
                    : current.filter((item) => item !== id)
                )
              }
              className={cn(
                "h-8 rounded-md px-3 text-[13px] font-semibold transition-colors",
                isShown ? "bg-taxi" : "bg-muted text-muted-foreground"
              )}
            >
              {algorithmName(id)}
            </button>
          )
        })}
        <Button
          variant="outline"
          size="sm"
          className="ml-auto"
          disabled={!plan}
          onClick={() => setRound((current) => current + 1)}
        >
          <RefreshCw />
          Chạy lại
        </Button>
      </div>

      {issue && (
        <Notice problem={{ message: issue.message, advice: issue.advice }} />
      )}
      {plan && (
        <p className="text-sm text-muted-foreground">
          {describeConditions(plan, setup, settings)}
        </p>
      )}
      {plan && !isReady && <EmptyNote>Đang chạy các thuật toán.</EmptyNote>}
      {rows.length > 0 && (
        <>
          <ResultTable rows={rows} measures={group.measures} />
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.measures.map((measure) => (
              <BarChart key={measure.key} rows={rows} measure={measure} />
            ))}
          </div>
          {showsPaths && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {rows.map(({ id, outcome }) => (
                <figure key={id} className="grid grid-cols-1 gap-1">
                  <LotThumbnail
                    setup={setup}
                    path={outcome?.path.filter((node) => {
                      const cell = cellOf(node)
                      return lot.symbolAt(cell) !== undefined
                    })}
                  />
                  <figcaption className="text-[13px] font-semibold">
                    {algorithmName(id)}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export function ComparisonDialog({ isOpen, onClose, ...conditions }) {
  return (
    <Dialog open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>So sánh thuật toán</DialogTitle>
          <DialogDescription>
            Cùng bản đồ, điểm xuất phát, đích và cấu hình chi phí. Mọi con số đo
            từ lần chạy vừa xong.
          </DialogDescription>
        </DialogHeader>
        <Comparison {...conditions} />
      </DialogContent>
    </Dialog>
  )
}
