import { memo } from "react"

import { CarArt } from "@/scene/car-art"
import { centerPx, slotRect } from "@/scene/metrics"
import { parkedLook } from "@/simulation/fleet"
import { parkedAngle, slotCenter } from "@/simulation/motion"

const KIND_COLOR = {
  standard: "var(--slot-free)",
  ev: "#8df08a",
  vip: "var(--taxi)",
  large: "#9ed0ff",
}

const KIND_GLYPH = {
  ev: "M1.5 -7.5 L-5 1.5 H-0.6 L-1.5 7.5 L5 -1.5 H0.6 Z",
  vip: "M0 -7.5 L2.2 -2.5 L7.6 -2 L3.5 1.5 L4.7 6.8 L0 4 L-4.7 6.8 L-3.5 1.5 L-7.6 -2 L-2.2 -2.5 Z",
  large: "M-7.5 -4.5 H2 V4 H-7.5 Z M3 -2 H6 L7.8 0.8 V4 H3 Z",
}

function SlotPaint({ slot, isOccupied, isReserved }) {
  const { x, y, width, height } = slotRect(slot)
  const back = slot.opensTo === "W" ? x + width : x
  const front = slot.opensTo === "W" ? x : x + width
  const inward = slot.opensTo === "W" ? 1 : -1
  const middle = y + height / 2
  const fill = isReserved ? "var(--taxi)" : "var(--slot-free)"

  return (
    <g>
      {!isOccupied && (
        <rect
          x={x + 5}
          y={y + 4}
          width={width - 10}
          height={height - 8}
          rx={4}
          fill={fill}
          fillOpacity={isReserved ? 0.32 : 0.26}
        />
      )}
      <path
        d={`M${front + inward * 5} ${y} H${back} V${y + height} H${front + inward * 5}`}
        fill="none"
        stroke="var(--paint)"
        strokeOpacity={0.9}
        strokeWidth={2.5}
      />
      {!isOccupied && isReserved && (
        <path
          transform={`translate(${x + width / 2} ${middle})`}
          d="M-6 8 V-8 H6 V8 L0 3 Z"
          fill="var(--taxi)"
        />
      )}
      {!isOccupied && !isReserved && slot.kind !== "standard" && (
        <path
          transform={`translate(${x + width / 2} ${middle}) scale(1.15)`}
          d={KIND_GLYPH[slot.kind]}
          fill={KIND_COLOR[slot.kind]}
        />
      )}
    </g>
  )
}

export const SlotsLayer = memo(function SlotsLayer({
  lot,
  occupied,
  reserved,
  hiddenSlotId,
  arrivedSlotIds,
}) {
  const taken = new Set(occupied)
  const held = new Set(reserved)
  const arrived = new Set(arrivedSlotIds.split(" "))
  if (hiddenSlotId) taken.delete(hiddenSlotId)
  return (
    <g>
      {lot.slots.map((slot) => (
        <SlotPaint
          key={slot.id}
          slot={slot}
          isOccupied={taken.has(slot.id) || arrived.has(slot.id)}
          isReserved={held.has(slot.id)}
        />
      ))}
      {lot.slots
        .filter(({ id }) => taken.has(id))
        .map((slot) => {
          const { x, y } = slotCenter(slot)
          const isBackedIn = (slot.mouth[1] * 2 + slot.mouth[0]) % 3 === 0
          const angle = parkedAngle(slot) + (isBackedIn ? 180 : 0)
          return (
            <g
              key={slot.id}
              transform={`translate(${centerPx(x)} ${centerPx(y)}) rotate(${angle})`}
            >
              <g className="animate-pop-in">
                <CarArt look={parkedLook(slot.id, slot.kind)} />
              </g>
            </g>
          )
        })}
    </g>
  )
})

export function SlotTag({ slot }) {
  const { x, y, width, height } = slotRect(slot)
  return (
    <g pointerEvents="none">
      <rect
        x={x + 3}
        y={y + 3}
        width={width - 6}
        height={height - 6}
        rx={5}
        fill="var(--asphalt-deep)"
        fillOpacity={0.88}
        stroke="#ffffff"
        strokeWidth={2.5}
      />
      <text
        x={x + width / 2}
        y={y + height / 2 + 6}
        textAnchor="middle"
        fontSize={17}
        fontWeight={700}
        fill="#ffffff"
      >
        {slot.id}
      </text>
    </g>
  )
}
