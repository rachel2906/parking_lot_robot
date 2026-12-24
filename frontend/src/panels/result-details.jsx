import { cn } from "@/lib/utils"
import { Term } from "@/panels/fields"
import { CarArt } from "@/scene/car-art"

import { formatNumber } from "@/simulation/frame"

export function StatGrid({ stats }) {
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      {stats.map(({ label, value, term }) => (
        <div key={label}>
          <dd className="text-[26px] leading-none font-bold tabular-nums">
            {value}
          </dd>
          <dt className="mt-1 text-[13px] text-muted-foreground">
            {term ? <Term id={term}>{label}</Term> : label}
          </dt>
        </div>
      ))}
    </dl>
  )
}

const CURVE_WIDTH = 270
const CURVE_HEIGHT = 74

export function CostCurve({ history, upTo }) {
  const highest = Math.max(...history)
  const lowest = Math.min(...history)
  const range = Math.max(highest - lowest, 1)
  const pointAt = (index) => ({
    x: 6 + (index / Math.max(history.length - 1, 1)) * (CURVE_WIDTH - 12),
    y: 8 + ((highest - history[index]) / range) * (CURVE_HEIGHT - 16),
  })
  const lineTo = (last) =>
    history
      .slice(0, last + 1)
      .map((_, index) => {
        const { x, y } = pointAt(index)
        return `${x},${y}`
      })
      .join(" ")
  const current = pointAt(upTo)

  return (
    <figure className="grid grid-cols-1 gap-1">
      <figcaption className="text-sm font-semibold">
        Chi phí qua từng lần đổi
      </figcaption>
      <svg
        viewBox={`0 0 ${CURVE_WIDTH} ${CURVE_HEIGHT}`}
        className="w-full rounded-md bg-secondary"
        role="img"
        aria-label={`Chi phí từ ${history[0]} xuống ${history[history.length - 1]}`}
      >
        <polyline
          points={lineTo(history.length - 1)}
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth={1.5}
        />
        <polyline
          points={lineTo(upTo)}
          fill="none"
          stroke="var(--sign)"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        <circle
          cx={current.x}
          cy={current.y}
          r={5}
          fill="var(--sign)"
          stroke="#ffffff"
          strokeWidth={2}
        />
      </svg>
      <p className="flex justify-between text-sm text-muted-foreground">
        <span>Cao nhất {formatNumber(highest)}</span>
        <span>Thấp nhất {formatNumber(lowest)}</span>
      </p>
    </figure>
  )
}

export function VehicleBoard({ vehicles }) {
  return (
    <ul className="grid grid-cols-1 gap-1">
      {vehicles.map((vehicle) => (
        <li
          key={vehicle.vehicleId}
          className={cn(
            "grid grid-cols-[2.75rem_1fr_auto] items-center gap-2 rounded-md px-1.5 py-1 transition-colors",
            vehicle.isActive ? "bg-taxi" : "bg-secondary"
          )}
        >
          <svg viewBox="-34 -17 68 34" className="w-11" aria-hidden>
            <CarArt look={vehicle.look} />
          </svg>
          <span className="text-[13px] leading-tight">
            <strong className="font-bold">{vehicle.vehicleId}</strong>{" "}
            {vehicle.requirement}
          </span>
          <span className="w-9 text-right font-bold">
            {vehicle.slotId ?? "–"}
          </span>
        </li>
      ))}
    </ul>
  )
}

const MOVE_LABELS = {
  advance: "Đi tiếp",
  wait: "Nhường",
}

export function MoveScores({ scores }) {
  return (
    <div className="grid grid-cols-1 gap-1.5">
      <h3 className="text-sm font-semibold">Điểm từng nước đi của R1</h3>
      <ul className="grid grid-cols-2 gap-1.5">
        {["advance", "wait"].map((move) => (
          <li
            key={move}
            className={cn(
              "rounded-md px-2.5 py-1.5",
              scores.chosen === move ? "bg-taxi" : "bg-secondary"
            )}
          >
            <span className="block text-xl leading-tight font-bold">
              {scores.values[move] ?? "–"}
            </span>
            <span className="text-sm">{MOVE_LABELS[move]}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Điểm −50 nghĩa là hai robot có thể kẹt đầu nhau.
      </p>
    </div>
  )
}
