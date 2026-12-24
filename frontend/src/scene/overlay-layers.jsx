import { cellOf } from "@/lot/layout"
import { CELL_PX, cellRect, centerPx, slotRect } from "@/scene/metrics"

import { slotCenter } from "@/simulation/motion"

function rectOf(lot, node) {
  const slot = lot.slotAtMouth(node)
  return slot ? slotRect(slot) : cellRect(cellOf(node))
}

function NodeFill({ lot, node, color }) {
  const { x, y, width, height } = rectOf(lot, node)
  return (
    <rect
      className="animate-cell-in"
      x={x + 2.5}
      y={y + 2.5}
      width={width - 5}
      height={height - 5}
      rx={6}
      fill={color}
      fillOpacity={0.78}
    />
  )
}

export function SearchLayer({ lot, search }) {
  if (!search) return null
  const visible = search.steps.slice(0, search.upTo + 1)
  const explored = new Set(visible.map(({ expanded }) => expanded))
  const frontier = new Set(
    visible.flatMap(({ added }) => added).filter((node) => !explored.has(node))
  )
  const current = visible[visible.length - 1]?.expanded
  const isRunning = search.upTo < search.steps.length - 1

  return (
    <g>
      {[...explored].map((node) => (
        <NodeFill key={node} lot={lot} node={node} color="var(--explored)" />
      ))}
      {[...frontier].map((node) => (
        <NodeFill key={node} lot={lot} node={node} color="var(--frontier)" />
      ))}
      {current && isRunning && (
        <rect
          {...rectOf(lot, current)}
          rx={7}
          fill="none"
          stroke="#ffffff"
          strokeWidth={4}
        />
      )}
    </g>
  )
}

function pointsOf(lot, nodes) {
  return nodes
    .map((node) => {
      const slot = lot.slotAtMouth(node)
      const [x, y] = cellOf(node)
      const point = slot ? slotCenter(slot) : { x, y }
      return `${centerPx(point.x)},${centerPx(point.y)}`
    })
    .join(" ")
}

export function RoutesLayer({ lot, routes }) {
  const isCrowded = routes.length > 2
  return routes.map(({ id, accent, nodes }) => {
    const points = pointsOf(lot, nodes)
    return (
      <g key={id} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <polyline
          points={points}
          stroke="var(--asphalt-deep)"
          strokeWidth={isCrowded ? 10 : 14}
          strokeOpacity={0.55}
        />
        <polyline
          points={points}
          stroke={accent}
          strokeWidth={isCrowded ? 6 : 9}
        />
        <polyline
          className="animate-route-flow"
          points={points}
          stroke="var(--asphalt-deep)"
          strokeWidth={isCrowded ? 2 : 3}
          strokeDasharray="8 16"
        />
      </g>
    )
  })
}

export function OldRoutesLayer({ lot, routes }) {
  return routes.map(({ id, nodes }) => (
    <polyline
      key={id}
      points={pointsOf(lot, nodes)}
      fill="none"
      stroke="#ff8b97"
      strokeWidth={5}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray="1 12"
    />
  ))
}

const TONE_COLOR = {
  goal: "#ffffff",
  candidate: "#ffffff",
  assigned: "#ffffff",
  rejected: "#ff5263",
  backtrack: "#ffb52e",
}

function SlotMarkShape({ slot, mark }) {
  const { x, y, width, height } = slotRect(slot)
  const color =
    mark.tone === "rejected" || mark.tone === "backtrack"
      ? TONE_COLOR[mark.tone]
      : (mark.accent ?? TONE_COLOR[mark.tone])
  const isCandidate = mark.tone === "candidate"
  return (
    <g>
      <rect
        x={x + 8}
        y={y + 4}
        width={width - 16}
        height={height - 8}
        rx={6}
        fill={mark.label ? "var(--asphalt-deep)" : color}
        fillOpacity={mark.label ? 0.94 : isCandidate ? 0.14 : 0.3}
        stroke={color}
        strokeWidth={isCandidate ? 2 : 3.5}
        strokeDasharray={isCandidate ? "6 5" : undefined}
      />
      {mark.label && (
        <g key={`${mark.label}-${mark.tone}`} className="animate-pop-in">
          <rect
            x={x + 8}
            y={y + 4}
            width={31}
            height={height - 8}
            rx={6}
            fill={color}
          />
          <g fontWeight={800} textAnchor="middle">
            <text
              x={x + 23.5}
              y={y + height / 2 + 6}
              fontSize={16}
              fill="var(--asphalt-deep)"
            >
              {mark.label}
            </text>
            <text
              x={x + 55.5}
              y={y + height / 2 + 5}
              fontSize={14}
              fill="#ffffff"
            >
              {mark.slotId}
            </text>
          </g>
        </g>
      )}
    </g>
  )
}

export function SlotMarksLayer({ lot, marks }) {
  return marks
    .filter(({ slotId }) => lot.hasSlot(slotId))
    .map((mark) => (
      <SlotMarkShape
        key={`${mark.slotId}-${mark.tone}`}
        slot={lot.findSlot(mark.slotId)}
        mark={mark}
      />
    ))
}

export function GoalPin({ slot, accent }) {
  const { x, y } = slotCenter(slot)
  return (
    <g transform={`translate(${centerPx(x)} ${centerPx(y) + 4})`}>
      <ellipse rx={9} ry={4} fill="#1e222a" fillOpacity={0.45} />
      <g className="animate-pin-bob">
        <path
          d="M0 0 C-5 -10 -15 -16 -15 -27 A15 15 0 0 1 15 -27 C15 -16 5 -10 0 0 Z"
          fill={accent}
          stroke="var(--asphalt-deep)"
          strokeWidth={2.5}
        />
        <circle cy={-27} r={6} fill="var(--asphalt-deep)" />
      </g>
    </g>
  )
}

export function AisleLoadLayer({ load }) {
  return load.map(({ aisle, count }) => {
    const x = aisle.x * CELL_PX
    const y = aisle.y * CELL_PX
    const width = aisle.width * CELL_PX
    const height = aisle.height * CELL_PX
    const isJammed = count > 1
    return (
      <g key={aisle.id}>
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          fill={isJammed ? "#ff5263" : "#6fe07f"}
          fillOpacity={isJammed ? Math.min(0.2 + count * 0.12, 0.75) : 0.3}
        />
        <g transform={`translate(${x + width / 2} ${y + height / 2})`}>
          <circle r={17} fill="var(--asphalt-deep)" />
          <text
            y={7}
            textAnchor="middle"
            fontSize={20}
            fontWeight={800}
            fill="#ffffff"
          >
            {count}
          </text>
        </g>
      </g>
    )
  })
}
