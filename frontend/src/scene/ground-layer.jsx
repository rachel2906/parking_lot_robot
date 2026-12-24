import { memo } from "react"

import { nodeId } from "@/lot/layout"
import {
  gateRoadOf,
  groupCells,
  listCenterLines,
  listLaneArrows,
  listNarrowEdges,
} from "@/scene/ground-shapes"
import { CELL_PX, centerPx } from "@/scene/metrics"

const PAD = 8
const SIDEWALK = 24
const FAR = 2400

const ROTATION = { E: 0, S: 90, W: 180, N: 270 }

function sizeAt(x, y) {
  return 16 + (Math.abs(Math.round(x * 7 + y * 13)) % 6)
}

function plantTrees(lot, roads) {
  const width = lot.width * CELL_PX
  const height = lot.height * CELL_PX
  const isOnRoad = (y, side) =>
    roads.some(
      (road) =>
        road.side === side &&
        y > road.top * CELL_PX - 74 &&
        y < (road.top + road.rows) * CELL_PX + 74
    )
  const columns = ["W", "E"].flatMap((side) => {
    const inner = side === "W" ? -58 : width + 58
    const outward = side === "W" ? -1 : 1
    return Array.from({ length: Math.ceil(height / 105) }, (_, index) => {
      const y = 52 + index * 105
      return [
        { x: inner, y, size: sizeAt(inner, y) },
        { x: inner + outward * 92, y: y + 48, size: sizeAt(inner, y) + 5 },
        { x: inner + outward * 178, y: y + 14, size: sizeAt(y, inner) + 3 },
      ].filter((tree) => !isOnRoad(tree.y, side))
    }).flat()
  })
  const rows = [-62, height + 62].flatMap((y) =>
    Array.from({ length: Math.ceil(width / 150) }, (_, index) => {
      const x = 70 + index * 150
      return { x, y: y + (index % 2) * 6, size: sizeAt(x, y) }
    })
  )
  return [...columns, ...rows]
}

function Tree({ x, y, size }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle cx={4} cy={5} r={size} fill="#4c7a1a" fillOpacity={0.28} />
      <circle r={size} fill="#3f8f36" />
      <path
        d={`M${-size} 0 A${size} ${size} 0 0 1 ${size} 0 Q${size * 0.2} ${-size * 0.35} ${-size} 0 Z`}
        fill="#57ab47"
      />
      <circle
        cx={-size * 0.3}
        cy={-size * 0.35}
        r={size * 0.28}
        fill="#7cc665"
      />
    </g>
  )
}

function LaneArrow({ cell, heading }) {
  return (
    <path
      transform={`translate(${centerPx(cell[0])} ${centerPx(cell[1])}) rotate(${ROTATION[heading]})`}
      d="M-12 -1.8 H3 V-5.6 L12 0 L3 5.6 V1.8 H-12 Z"
      fill="var(--paint)"
      fillOpacity={0.5}
    />
  )
}

function GrassIsland({ x, y, width, height }) {
  const isThin = width === 1 || height === 1
  const plants = Array.from({ length: height }, (_, row) =>
    Array.from({ length: width }, (_, column) => ({ row, column }))
  )
    .flat()
    .filter(({ row, column }) => isThin || (row + column) % 2 === 0)
  return (
    <g>
      <rect
        x={x * CELL_PX + 3}
        y={y * CELL_PX + 3}
        width={width * CELL_PX - 6}
        height={height * CELL_PX - 6}
        rx={9}
        fill="var(--grass)"
        stroke="var(--paint)"
        strokeWidth={4}
      />
      {plants.map(({ row, column }) => {
        const centerX = centerPx(x + column)
        const centerY = centerPx(y + row)
        return isThin ? (
          <g key={`${row}-${column}`}>
            <circle cx={centerX - 7} cy={centerY} r={9} fill="#3f8f36" />
            <circle cx={centerX + 8} cy={centerY + 1} r={7} fill="#57ab47" />
          </g>
        ) : (
          <Tree
            key={`${row}-${column}`}
            x={centerX}
            y={centerY}
            size={12 + ((row * 3 + column) % 4)}
          />
        )
      })}
    </g>
  )
}

function WallBlock({ x, y, width, height }) {
  const left = x * CELL_PX + 2
  const top = y * CELL_PX + 2
  const right = left + width * CELL_PX - 4
  const bottom = top + height * CELL_PX - 4
  return (
    <g>
      <rect
        x={left + 3}
        y={top + 4}
        width={right - left}
        height={bottom - top}
        rx={3}
        fill="#1e222a"
        fillOpacity={0.45}
      />
      <rect
        x={left}
        y={top}
        width={right - left}
        height={bottom - top}
        rx={3}
        fill="#9aa1ad"
      />
      <rect
        x={left + 5}
        y={top + 5}
        width={right - left - 10}
        height={bottom - top - 10}
        rx={2}
        fill="#c3c8d0"
      />
    </g>
  )
}

function RoadStub({ road, lotWidth }) {
  const isWest = road.side === "W"
  const x = isWest ? -FAR : lotWidth - PAD
  const y = road.top * CELL_PX
  const height = road.rows * CELL_PX
  return (
    <g>
      <rect
        x={x}
        y={y - PAD - 5}
        width={FAR + PAD}
        height={height + (PAD + 5) * 2}
        fill="var(--paint)"
      />
      <rect
        x={x}
        y={y - PAD}
        width={FAR + PAD}
        height={height + PAD * 2}
        fill="var(--asphalt)"
      />
      {road.rows === 2 && (
        <path
          d={`M${isWest ? -PAD - 14 : lotWidth + PAD + 14} ${y + CELL_PX} H${isWest ? -FAR : lotWidth + FAR}`}
          stroke="var(--paint)"
          strokeWidth={3}
          strokeDasharray="18 14"
        />
      )}
    </g>
  )
}

function toPixels(line) {
  return {
    x1: line.x1 * CELL_PX,
    y1: line.y1 * CELL_PX,
    x2: line.x2 * CELL_PX,
    y2: line.y2 * CELL_PX,
  }
}

export const GroundLayer = memo(function GroundLayer({ lot }) {
  const width = lot.width * CELL_PX
  const height = lot.height * CELL_PX
  const outer = PAD + 5 + SIDEWALK
  const roads = lot.gates.map((gate) => gateRoadOf(lot, gate))
  return (
    <g>
      {plantTrees(lot, roads).map((tree) => (
        <Tree key={`${tree.x},${tree.y}`} {...tree} />
      ))}
      <rect
        x={-outer - 3}
        y={-outer - 3}
        width={width + (outer + 3) * 2}
        height={height + (outer + 3) * 2}
        fill="var(--paint)"
      />
      <rect
        x={-outer}
        y={-outer}
        width={width + outer * 2}
        height={height + outer * 2}
        fill="var(--kerb)"
      />
      <rect
        x={-PAD - 5}
        y={-PAD - 5}
        width={width + (PAD + 5) * 2}
        height={height + (PAD + 5) * 2}
        fill="var(--paint)"
      />
      {roads.map((road) => (
        <RoadStub key={road.gate.id} road={road} lotWidth={width} />
      ))}
      <rect
        x={-PAD}
        y={-PAD}
        width={width + PAD * 2}
        height={height + PAD * 2}
        fill="var(--asphalt)"
      />
      <g stroke="var(--paint)" strokeOpacity={0.45} strokeWidth={2}>
        {listCenterLines(lot).map((line) => (
          <line
            key={`${line.x1},${line.y1},${line.x2}`}
            {...toPixels(line)}
            strokeDasharray="10 10"
          />
        ))}
      </g>
      {listLaneArrows(lot).map(({ cell, heading }) => (
        <LaneArrow key={nodeId(cell)} cell={cell} heading={heading} />
      ))}
      {groupCells(lot, "#").map((block) => (
        <GrassIsland key={`${block.x},${block.y}`} {...block} />
      ))}
      {groupCells(lot, "W").map((block) => (
        <WallBlock key={`${block.x},${block.y}`} {...block} />
      ))}
      <g
        stroke="var(--taxi)"
        strokeWidth={4}
        strokeDasharray="12 8"
        fill="none"
      >
        {listNarrowEdges(lot).map((line) => (
          <line
            key={`${line.x1},${line.y1},${line.x2},${line.y2}`}
            {...toPixels(line)}
          />
        ))}
      </g>
    </g>
  )
})
