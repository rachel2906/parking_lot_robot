import { useMemo, useRef, useState } from "react"

import { isSameCell, lotOf } from "@/lot/layout"

import { CarArt } from "@/scene/car-art"
import { CarsLayer, SensorArea, SpeechBubble } from "@/scene/cars-layer"
import { GatesLayer } from "@/scene/gates-layer"
import { GroundLayer } from "@/scene/ground-layer"
import { canDrop, itemAt } from "@/scene/lot-editing"
import {
  CELL_PX,
  cellRect,
  slotRect,
  VIEW_MARGIN_X,
  VIEW_MARGIN_Y,
} from "@/scene/metrics"
import { ObstacleArt, ObstaclesLayer } from "@/scene/obstacles-layer"
import {
  AisleLoadLayer,
  GoalPin,
  OldRoutesLayer,
  RoutesLayer,
  SearchLayer,
  SlotMarksLayer,
} from "@/scene/overlay-layers"
import { RobotArt } from "@/scene/robot-art"
import { ConflictsLayer, RobotsLayer, TethersLayer } from "@/scene/robots-layer"
import { SlotsLayer, SlotTag } from "@/scene/slots-layer"
import { accentOf, parkedLook } from "@/simulation/fleet"
import { EMPTY_FRAME } from "@/simulation/frame"

const DRAG_THRESHOLD_PX = 6

function listArrivedSlots(lot, frame) {
  return frame.cars
    .filter(({ phase }) => phase === "parked")
    .flatMap(({ x, y }) => lot.slotCovering([Math.floor(x), y])?.id ?? [])
    .join(" ")
}

function DragGhost({ item }) {
  switch (item.kind) {
    case "obstacle":
      return <ObstacleArt kind={item.obstacleKind} />
    case "parked-car":
      return <CarArt look={parkedLook(item.slotId, "standard")} />
    case "robot":
      return <RobotArt accent={accentOf(item.robotId)} />
    case "goal":
      return (
        <path
          d="M0 12 C-5 2 -15 -4 -15 -15 A15 15 0 0 1 15 -15 C15 -4 5 2 0 12 Z"
          fill="var(--robot-1)"
          stroke="var(--asphalt-deep)"
          strokeWidth={2.5}
        />
      )
  }
}

function DropHint({ lot, cell, isAllowed }) {
  const slot = lot.slotCovering(cell)
  const { x, y, width, height } = slot ? slotRect(slot) : cellRect(cell)
  return (
    <rect
      x={x + 2}
      y={y + 2}
      width={width - 4}
      height={height - 4}
      rx={6}
      fill={isAllowed ? "#ffffff" : "#ff5263"}
      fillOpacity={0.25}
      stroke={isAllowed ? "#ffffff" : "#ff5263"}
      strokeWidth={3}
    />
  )
}

function StartMark({ cell }) {
  const { x, y, width, height } = cellRect(cell)
  return (
    <rect
      x={x + 3}
      y={y + 3}
      width={width - 6}
      height={height - 6}
      rx={6}
      fill="none"
      stroke="var(--robot-1)"
      strokeWidth={3}
      strokeDasharray="7 5"
    />
  )
}

export function LotScene({
  setup,
  frame,
  transitionMs,
  sensorRadius,
  canMoveGoal,
  hasRobots,
  isPainting,
  selectedSlotId,
  selectedRobotId,
  onCellClick,
  onPaint,
  onDrop,
  onHover,
}) {
  const svgRef = useRef(null)
  const pressRef = useRef(null)
  const [drag, setDrag] = useState(null)
  const [hovered, setHovered] = useState(null)
  const lot = useMemo(() => lotOf(setup.map), [setup.map])
  const view = frame ?? EMPTY_FRAME
  const goalSlot =
    canMoveGoal &&
    setup.goal.kind === "slot" &&
    lot.hasSlot(setup.goal.slotId) &&
    view.marks.every(({ slotId, tone }) => {
      return (
        tone !== "goal" ||
        (setup.goal.kind === "slot" && slotId === setup.goal.slotId)
      )
    })
      ? lot.findSlot(setup.goal.slotId)
      : null
  const leadCar = view.cars[0]
  const isGoalReached = view.cars.some(({ phase }) => phase === "parked")
  const hoveredSlot = hovered && !drag ? lot.slotCovering(hovered) : null
  const selectedSlot =
    selectedSlotId && lot.hasSlot(selectedSlotId)
      ? lot.findSlot(selectedSlotId)
      : null

  function locate(event) {
    const matrix = svgRef.current?.getScreenCTM()
    if (!matrix) return null
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse()
    )
    const cell = [Math.floor(point.x / CELL_PX), Math.floor(point.y / CELL_PX)]
    const isInside =
      cell[0] >= 0 &&
      cell[1] >= 0 &&
      cell[0] < lot.width &&
      cell[1] < lot.height
    return { x: point.x, y: point.y, cell: isInside ? cell : null }
  }

  function handlePress(event) {
    if (event.button !== 0) return
    const spot = locate(event)
    if (!spot?.cell) return
    pressRef.current = {
      origin: spot.cell,
      last: spot.cell,
      item: isPainting
        ? null
        : itemAt(setup, spot.cell, { canMoveGoal, hasRobots }),
      clientX: event.clientX,
      clientY: event.clientY,
    }
    if (isPainting) onPaint(spot.cell, false)
    if (event.pointerType !== "touch") {
      event.currentTarget.setPointerCapture(event.pointerId)
    }
  }

  function hover(cell) {
    const isUnchanged =
      cell === hovered || (cell && hovered && isSameCell(cell, hovered))
    if (isUnchanged) return
    setHovered(cell)
    onHover(cell)
  }

  function handleMove(event) {
    const spot = locate(event)
    if (!spot) return
    hover(spot.cell)
    const press = pressRef.current
    if (!press || event.pointerType === "touch") return
    if (isPainting) {
      if (spot.cell && !isSameCell(spot.cell, press.last)) {
        press.last = spot.cell
        onPaint(spot.cell, true)
      }
      return
    }
    if (!press.item) return
    const distance = Math.hypot(
      event.clientX - press.clientX,
      event.clientY - press.clientY
    )
    if (drag || distance > DRAG_THRESHOLD_PX) {
      setDrag({ item: press.item, ...spot })
    }
  }

  function handleRelease(event) {
    const press = pressRef.current
    pressRef.current = null
    if (isPainting) return
    const spot = locate(event)
    if (drag) {
      setDrag(null)
      if (spot?.cell && !(press && isSameCell(press.origin, spot.cell))) {
        onDrop(drag.item, spot.cell)
      }
      return
    }
    if (press && spot?.cell && isSameCell(press.origin, spot.cell)) {
      onCellClick(spot.cell)
    }
  }

  function handleCancel() {
    pressRef.current = null
    setDrag(null)
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`${-VIEW_MARGIN_X} ${-VIEW_MARGIN_Y} ${lot.width * CELL_PX + VIEW_MARGIN_X * 2} ${lot.height * CELL_PX + VIEW_MARGIN_Y * 2}`}
      className={`block size-full touch-manipulation overflow-visible select-none ${drag ? "cursor-grabbing" : isPainting ? "cursor-crosshair" : "cursor-pointer"}`}
      role="img"
      aria-label={`Bản đồ bãi đỗ xe ${lot.width} cột, ${lot.height} hàng, ${lot.slots.length} ô đỗ`}
      onPointerDown={handlePress}
      onPointerMove={handleMove}
      onPointerUp={handleRelease}
      onPointerCancel={handleCancel}
      onPointerLeave={() => hover(null)}
    >
      <GroundLayer lot={lot} />
      <SlotsLayer
        lot={lot}
        occupied={view.occupied ?? setup.occupied}
        reserved={setup.reserved}
        hiddenSlotId={
          canMoveGoal && setup.start.kind === "slot" ? setup.start.slotId : null
        }
        arrivedSlotIds={listArrivedSlots(lot, view)}
      />
      {view.aisleLoad && <AisleLoadLayer load={view.aisleLoad} />}
      <SearchLayer lot={lot} search={view.search} />
      {canMoveGoal && setup.start.kind === "cell" && (
        <StartMark cell={setup.start.cell} />
      )}
      {view.seenObstacles && leadCar?.phase === "driving" && (
        <SensorArea
          car={leadCar}
          radius={sensorRadius}
          durationMs={transitionMs}
        />
      )}
      <OldRoutesLayer lot={lot} routes={view.oldRoutes} />
      <RoutesLayer lot={lot} routes={view.routes} />
      <SlotMarksLayer lot={lot} marks={view.marks} />
      <ObstaclesLayer
        obstacles={view.obstacles ?? setup.obstacles}
        seenObstacles={view.seenObstacles}
      />
      <TethersLayer robots={view.robots} cars={view.cars} />
      <CarsLayer cars={view.cars} durationMs={transitionMs} />
      <RobotsLayer
        robots={view.robots}
        durationMs={transitionMs}
        selectedRobotId={selectedRobotId}
      />
      <GatesLayer
        lot={lot}
        closedGates={view.closedGates ?? setup.closedGates}
        cars={view.cars}
        robots={view.robots}
      />
      <ConflictsLayer
        map={setup.map}
        conflicts={view.conflicts}
        robots={view.robots}
      />
      {goalSlot && !isGoalReached && (
        <GoalPin slot={goalSlot} accent="var(--robot-1)" />
      )}
      {view.bubble && <SpeechBubble bubble={view.bubble} cars={view.cars} />}
      {selectedSlot && <SlotTag slot={selectedSlot} />}
      {hoveredSlot && hoveredSlot !== selectedSlot && (
        <SlotTag slot={hoveredSlot} />
      )}
      {drag && (
        <g pointerEvents="none">
          {drag.cell && (
            <DropHint
              lot={lot}
              cell={drag.cell}
              isAllowed={canDrop(setup, drag.item, drag.cell)}
            />
          )}
          <g transform={`translate(${drag.x} ${drag.y})`} opacity={0.9}>
            <DragGhost item={drag.item} />
          </g>
        </g>
      )}
    </svg>
  )
}
