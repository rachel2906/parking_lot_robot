import { CarArt } from "@/scene/car-art"
import { CELL_PX, centerPx } from "@/scene/metrics"
import { RobotArt } from "@/scene/robot-art"

const ROBOT_LEAD = CELL_PX * 1.16

function glide(transform, durationMs) {
  return {
    transform,
    transition: durationMs > 0 ? `transform ${durationMs}ms linear` : undefined,
  }
}

function UprightLabel({ angle, durationMs, text, size }) {
  return (
    <g style={glide(`rotate(${-angle}deg)`, durationMs)}>
      <text
        y={size * 0.36}
        textAnchor="middle"
        fontSize={size}
        fontWeight={800}
        fill="#262b34"
        stroke="#ffffff"
        strokeWidth={3.5}
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        {text}
      </text>
    </g>
  )
}

function Car({ car, durationMs }) {
  const hasRobot =
    car.robotId !== null && (car.phase === "driving" || car.phase === "waiting")
  return (
    <g
      style={{
        ...glide(
          `translate(${centerPx(car.x)}px, ${centerPx(car.y)}px)`,
          durationMs
        ),
        opacity: car.phase === "gone" ? 0 : 1,
      }}
    >
      <g style={glide(`rotate(${car.angle}deg)`, durationMs)}>
        {car.phase === "driving" && car.robotId !== null && (
          <path
            d="M30 -9 L74 -24 V24 L30 9 Z"
            fill="#fff3b0"
            fillOpacity={0.22}
          />
        )}
        <CarArt look={car.look} />
        <UprightLabel
          angle={car.angle}
          durationMs={durationMs}
          text={car.id}
          size={14}
        />
        <g
          style={{
            opacity: hasRobot ? 1 : 0,
            transition: "opacity 200ms ease-out",
          }}
          transform={`translate(${ROBOT_LEAD} 0)`}
        >
          {car.phase === "waiting" && (
            <circle
              className="animate-robot-pulse"
              r={13}
              fill="none"
              stroke={car.accent}
              strokeWidth={3}
            />
          )}
          <RobotArt accent={car.accent} />
          <UprightLabel
            angle={car.angle}
            durationMs={durationMs}
            text={car.robotId ?? ""}
            size={12}
          />
        </g>
      </g>
    </g>
  )
}

export function CarsLayer({ cars, durationMs }) {
  return cars.map((car) => (
    <Car key={car.id} car={car} durationMs={durationMs} />
  ))
}

export function SensorArea({ car, radius, durationMs }) {
  const reach = (radius + 0.5) * CELL_PX
  return (
    <g
      style={glide(
        `translate(${centerPx(car.x)}px, ${centerPx(car.y)}px)`,
        durationMs
      )}
    >
      <path
        d={`M0 ${-reach} L${reach} 0 L0 ${reach} L${-reach} 0 Z`}
        fill={car.accent}
        fillOpacity={0.13}
        stroke={car.accent}
        strokeWidth={2}
        strokeDasharray="7 7"
      />
    </g>
  )
}

export function SpeechBubble({ bubble, cars }) {
  const car = cars.find(({ id }) => id === bubble.carId)
  if (!car) return null
  const width = bubble.text.length * 9.5 + 24
  const isVertical = Math.abs(Math.round(car.angle / 90)) % 2 === 1
  const x = centerPx(car.x) - (isVertical ? width / 2 + 28 : 0)
  const y = centerPx(car.y) + (isVertical ? 14 : -34)
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="animate-pop-in">
        <path
          d={
            isVertical
              ? `M${width / 2 - 2} -21 L${width / 2 + 11} -14 L${width / 2 - 2} -7 Z`
              : "M-7 -2 L0 10 L7 -2 Z"
          }
          fill="#ffffff"
        />
        <rect
          x={-width / 2}
          y={-28}
          width={width}
          height={28}
          rx={7}
          fill="#ffffff"
        />
        <text
          y={-8.5}
          textAnchor="middle"
          fontSize={16}
          fontWeight={700}
          fill={bubble.isYielding ? "var(--stop)" : "var(--ink)"}
        >
          {bubble.text}
        </text>
      </g>
    </g>
  )
}
