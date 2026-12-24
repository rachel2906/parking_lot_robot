import { memo } from "react"

import { lotOf } from "@/lot/layout"
import { resolveStart } from "@/lot/setup"
import { groupCells } from "@/scene/ground-shapes"
import { cellOf } from "@/lot/layout"

const PAINT = ["#f0455a", "#1c86de", "#ffd62e", "#d3dadd", "#ff8a2e", "#53b848"]

export const LotThumbnail = memo(function LotThumbnail({
  setup,
  path,
  className,
}) {
  const lot = lotOf(setup.map)
  const occupied = new Set(setup.occupied)
  const start = resolveStart(setup)
  const goal =
    setup.goal.kind === "slot" && lot.hasSlot(setup.goal.slotId)
      ? lot.findSlot(setup.goal.slotId)
      : null
  const [startX, startY] = start ? cellOf(start.node) : [0, 0]
  const points = path?.map((node) => {
    const [x, y] = cellOf(node)
    return `${x + 0.5},${y + 0.5}`
  })
  return (
    <svg
      viewBox={`-1 -1 ${lot.width + 2} ${lot.height + 2}`}
      className={className ?? "block w-full rounded-sm bg-asphalt"}
      aria-hidden
    >
      {["#", "W"].flatMap((symbol) =>
        groupCells(lot, symbol).map(({ x, y, width, height }) => (
          <rect
            key={`${symbol}${x},${y}`}
            x={x + 0.1}
            y={y + 0.1}
            width={width - 0.2}
            height={height - 0.2}
            rx={0.3}
            fill={symbol === "#" ? "#93c83e" : "#c3c8d0"}
          />
        ))
      )}
      {lot.slots.map((slot, index) => {
        const x = slot.opensTo === "W" ? slot.mouth[0] : slot.mouth[0] - 1
        const isTaken = occupied.has(slot.id)
        return (
          <rect
            key={slot.id}
            x={x + 0.15}
            y={slot.mouth[1] + 0.15}
            width={1.7}
            height={0.7}
            rx={0.2}
            fill={isTaken ? PAINT[(index * 5) % PAINT.length] : "#59616f"}
          />
        )
      })}
      {setup.obstacles.map(({ cell }) => (
        <circle
          key={cell.join(",")}
          cx={cell[0] + 0.5}
          cy={cell[1] + 0.5}
          r={0.75}
          fill="#ff7a1f"
          stroke="#ffffff"
          strokeWidth={0.25}
        />
      ))}
      {points && (
        <polyline
          points={points.join(" ")}
          fill="none"
          stroke="#2fd3ff"
          strokeWidth={0.55}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {start && (
        <circle
          cx={startX + 0.5}
          cy={startY + 0.5}
          r={0.85}
          fill="#2fd3ff"
          stroke="#ffffff"
          strokeWidth={0.25}
        />
      )}
      {goal && (
        <circle
          cx={goal.mouth[0] + (goal.opensTo === "W" ? 1 : 0)}
          cy={goal.mouth[1] + 0.5}
          r={0.95}
          fill="none"
          stroke="#2fd3ff"
          strokeWidth={0.55}
        />
      )}
    </svg>
  )
})
