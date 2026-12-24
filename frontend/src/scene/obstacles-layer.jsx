import { nodeId } from "@/lot/layout"

import { CarArt } from "@/scene/car-art"
import { centerPx } from "@/scene/metrics"

function BarrierArt() {
  return (
    <g>
      {[-13, 13].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect x={-6} y={6} width={12} height={4} rx={1} fill="#b8450a" />
          <path d="M-5 7 L-1.6 -10 H1.6 L5 7 Z" fill="#ff7a1f" />
          <path d="M-3.6 0 L-2.8 -4 H2.8 L3.6 0 Z" fill="#ffffff" />
        </g>
      ))}
      <rect
        x={-15}
        y={-6}
        width={30}
        height={8}
        rx={1.5}
        fill="#ffffff"
        stroke="#c9283c"
        strokeWidth={1.5}
      />
      <path
        d="M-10 2 L-5 -6 H-0.5 L-5.5 2 Z M1 2 L6 -6 H10.5 L5.5 2 Z"
        fill="#e02235"
      />
    </g>
  )
}

function PedestrianArt() {
  return (
    <g>
      <ellipse cy={15} rx={10} ry={3.5} fill="#1e222a" fillOpacity={0.4} />
      <g
        fill="none"
        stroke="#ffffff"
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M0 -4 V3 L-5 13 M0 3 L5 13 M-7 3 L0 -4 L7 3 M0 -12 v0.1" />
      </g>
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path
          className="animate-walk-sway"
          d="M0 3 L-5 13 M0 3 L5 13"
          stroke="#2f5fb3"
          strokeWidth={4.5}
        />
        <path d="M-7 3 L0 -4 L7 3" stroke="#f2b48a" strokeWidth={3.5} />
        <path d="M0 -4 V3" stroke="#f0455a" strokeWidth={8} />
      </g>
      <circle cy={-12} r={5} fill="#f2b48a" />
      <path d="M-5 -12.5 A5 5 0 0 1 5 -12.5 Q0 -15 -5 -12.5 Z" fill="#4a2f22" />
    </g>
  )
}

function BrokenCarArt() {
  return (
    <g>
      <g transform="rotate(58) scale(0.86)">
        <CarArt look={{ body: "hatchback", paint: "silver" }} />
      </g>
      <g className="animate-hazard-blink" fill="#ffb52e">
        <circle cx={18} cy={13} r={3} />
        <circle cx={-17} cy={-14} r={3} />
      </g>
      <path
        d="M0 -11 L10.5 7.5 H-10.5 Z"
        fill="#ffd62e"
        stroke="#262b34"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        d="M0 -4.5 V1.5 M0 4.3 V4.6"
        stroke="#262b34"
        strokeWidth={2.6}
        strokeLinecap="round"
      />
    </g>
  )
}

export function ObstacleArt({ kind }) {
  switch (kind) {
    case "barrier":
      return <BarrierArt />
    case "pedestrian":
      return <PedestrianArt />
    case "broken-car":
      return <BrokenCarArt />
  }
}

export function ObstaclesLayer({ obstacles, seenObstacles }) {
  return obstacles.map(({ cell, kind }) => {
    const node = nodeId(cell)
    const isSeen = seenObstacles === null || seenObstacles.includes(node)
    return (
      <g
        key={`${node}-${isSeen}`}
        transform={`translate(${centerPx(cell[0])} ${centerPx(cell[1])})`}
      >
        <g className="animate-pop-in" opacity={isSeen ? 1 : 0.38}>
          <ObstacleArt kind={kind} />
        </g>
        {!isSeen && (
          <circle
            r={18}
            fill="none"
            stroke="#ffffff"
            strokeWidth={2}
            strokeDasharray="5 5"
          />
        )}
      </g>
    )
  })
}
