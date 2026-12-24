import { gateRoadOf } from "@/scene/ground-shapes"
import { CELL_PX } from "@/scene/metrics"

const OPEN_REACH = 1.7

function isPassing(gate, movers) {
  return movers.some(
    ({ x, y }) =>
      Math.abs(y - gate.cell[1]) < 0.6 &&
      Math.abs(x - gate.cell[0]) <= OPEN_REACH
  )
}

function GateFurniture({ lot, gate, isClosed, isOpen }) {
  const { side, top, rows, isUpper } = gateRoadOf(lot, gate)
  const isLeft = side === "W"
  const lotWidth = lot.width * CELL_PX
  const armLength = CELL_PX * rows + 10
  const kerbX = isLeft ? -6 : lotWidth + 6
  const roadTop = top * CELL_PX
  const pivotY = isUpper ? roadTop + CELL_PX * rows + 5 : roadTop - 5
  const towardRoad = isUpper ? -1 : 1
  const swing = (isLeft ? 1 : -1) * (isUpper ? -1 : 1) * 82
  const signX = isLeft ? kerbX - 26 : kerbX + 26
  const signY = pivotY - towardRoad * 30
  const isEntry = gate.role === "entry"
  const pointsRight = isEntry === isLeft

  return (
    <g>
      <g transform={`translate(${kerbX} ${pivotY})`}>
        <g
          style={{
            transform: `rotate(${isOpen && !isClosed ? swing : 0}deg)`,
            transition: "transform 260ms ease-out",
          }}
        >
          {Array.from({ length: 6 }, (_, index) => (
            <rect
              key={index}
              x={-2.5}
              y={
                towardRoad < 0
                  ? -((index + 1) * armLength) / 6
                  : (index * armLength) / 6
              }
              width={5}
              height={armLength / 6}
              fill={index % 2 === 0 ? "#e02235" : "#ffffff"}
            />
          ))}
        </g>
        <rect
          x={-8}
          y={-8}
          width={16}
          height={16}
          rx={3}
          fill="var(--asphalt-deep)"
        />
        <circle
          r={3.5}
          fill={isClosed ? "#ff5263" : isOpen ? "#6fe07f" : "var(--taxi)"}
        />
      </g>
      <g transform={`translate(${signX} ${signY})`}>
        <rect
          x={-21}
          y={-17}
          width={42}
          height={34}
          rx={6}
          fill={
            isClosed ? "var(--stop)" : isEntry ? "var(--sign)" : "var(--go)"
          }
          stroke="#ffffff"
          strokeWidth={3}
        />
        <text
          x={-7}
          y={8}
          textAnchor="middle"
          fontSize={22}
          fontWeight={800}
          fill="#ffffff"
        >
          {gate.id}
        </text>
        <path
          transform={`translate(10 0) scale(${pointsRight ? 1 : -1} 1)`}
          d="M-5 -2 H0 V-6 L7 0 L0 6 V2 H-5 Z"
          fill="#ffffff"
        />
      </g>
      {isClosed && (
        <g
          transform={`translate(${isLeft ? kerbX - 32 : kerbX + 32} ${(gate.cell[1] + 0.5) * CELL_PX})`}
        >
          <circle r={16} fill="var(--stop)" stroke="#ffffff" strokeWidth={3} />
          <rect x={-9} y={-3} width={18} height={6} fill="#ffffff" />
        </g>
      )}
    </g>
  )
}

export function GatesLayer({ lot, closedGates, cars, robots }) {
  const moving = [
    ...cars.filter(({ phase }) => phase === "driving" || phase === "gone"),
    ...robots.filter(({ leadsVehicleId }) => leadsVehicleId !== null),
  ]
  return lot.gates.map((gate) => (
    <GateFurniture
      key={gate.id}
      lot={lot}
      gate={gate}
      isClosed={closedGates.includes(gate.id)}
      isOpen={isPassing(gate, moving)}
    />
  ))
}
