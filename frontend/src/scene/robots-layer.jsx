import { cellOf, lotOf } from "@/lot/layout"
import { cellRect, centerPx, slotRect } from "@/scene/metrics"
import { RobotArt } from "@/scene/robot-art"

export const STATUS_COLOR = {
  idle: "#c3c8d0",
  moving: "#2fd3ff",
  waiting: "#ffb52e",
  completed: "#6fe07f",
  error: "#ff5263",
}

function glide(transform, durationMs) {
  return {
    transform,
    transition: durationMs > 0 ? `transform ${durationMs}ms linear` : undefined,
  }
}

function RobotUnit({ robot, durationMs, isSelected }) {
  const statusColor = STATUS_COLOR[robot.status]
  return (
    <g
      style={glide(
        `translate(${centerPx(robot.x)}px, ${centerPx(robot.y)}px)`,
        durationMs
      )}
    >
      {isSelected && (
        <circle
          className="animate-robot-pulse"
          r={16}
          fill="none"
          stroke="#ffffff"
          strokeWidth={3}
        />
      )}
      <circle r={18} fill="var(--asphalt-deep)" fillOpacity={0.55} />
      <circle r={18} fill="none" stroke={statusColor} strokeWidth={3} />
      <g style={glide(`rotate(${robot.angle}deg)`, durationMs)}>
        <g transform="scale(1.08)">
          <RobotArt accent={robot.accent} />
        </g>
      </g>
      <text
        y={4.6}
        textAnchor="middle"
        fontSize={12.5}
        fontWeight={800}
        fill="#262b34"
      >
        {robot.id}
      </text>
      {robot.status === "error" && (
        <g transform="translate(14 -15)">
          <circle r={8} fill="var(--stop)" stroke="#ffffff" strokeWidth={2} />
          <path
            d="M0 -4 V1 M0 3.6 V3.8"
            stroke="#ffffff"
            strokeWidth={2.4}
            strokeLinecap="round"
          />
        </g>
      )}
    </g>
  )
}

export function RobotsLayer({ robots, durationMs, selectedRobotId }) {
  return robots.map((robot) => (
    <RobotUnit
      key={robot.id}
      robot={robot}
      durationMs={durationMs}
      isSelected={robot.id === selectedRobotId}
    />
  ))
}

export function TethersLayer({ robots, cars }) {
  return robots.map(({ id, accent, x, y, leadsVehicleId }) => {
    const car = cars.find((item) => item.id === leadsVehicleId)
    return car ? (
      <line
        key={id}
        x1={centerPx(x)}
        y1={centerPx(y)}
        x2={centerPx(car.x)}
        y2={centerPx(car.y)}
        stroke={accent}
        strokeWidth={4}
        strokeDasharray="3 4"
      />
    ) : null
  })
}

export function ConflictsLayer({ map, conflicts, robots }) {
  const lot = lotOf(map)
  return conflicts.map(({ id, node, label }) => {
    const slot = lot.slotAtMouth(node)
    const { x, y, width, height } = slot
      ? slotRect(slot)
      : cellRect(cellOf(node))
    const centerX = x + width / 2
    const labelWidth = label.length * 7.6 + 34
    const [, row] = cellOf(node)
    const isCrowdedAt = (labelRow) =>
      labelRow < 0 ||
      robots.some(
        (robot) =>
          robot.y === labelRow && Math.abs(centerPx(robot.x) - centerX) < 80
      )
    const isBelow = isCrowdedAt(row - 1) && !isCrowdedAt(row + 1)
    return (
      <g key={id}>
        <rect
          className="animate-conflict"
          x={x - 2}
          y={y - 2}
          width={width + 4}
          height={height + 4}
          rx={7}
          fill="#ff5263"
          fillOpacity={0.35}
          stroke="#ff5263"
          strokeWidth={4}
        />
        <g
          transform={`translate(${centerX} ${isBelow ? y + height + 18 : y - 16})`}
        >
          <g className="animate-pop-in">
            <rect
              x={-labelWidth / 2}
              y={-12}
              width={labelWidth}
              height={24}
              rx={6}
              fill="var(--stop)"
              stroke="#ffffff"
              strokeWidth={2}
            />
            <path
              transform={`translate(${-labelWidth / 2 + 13} 0)`}
              d="M0 -6 L6.5 5.5 H-6.5 Z"
              fill="#ffffff"
            />
            <text
              x={8}
              y={4.8}
              textAnchor="middle"
              fontSize={13.5}
              fontWeight={700}
              fill="#ffffff"
            >
              {label}
            </text>
          </g>
        </g>
      </g>
    )
  })
}
