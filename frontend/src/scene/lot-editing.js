import { describePosition, isSameCell, lotOf, nodeId } from "@/lot/layout"
import {
  hasObstacle,
  moveRobot,
  paintLane,
  paintWall,
  placeSlot,
  robotAt,
  setSlotStatus,
  slotStatus,
  toggleGate,
  toggleObstacle,
  toggleRobot,
} from "@/lot/map-editing"

export const SLOT_KIND_NAMES = {
  standard: "Thường",
  large: "Rộng",
  vip: "Ưu tiên",
  ev: "Sạc điện",
}

export const SLOT_STATUS_NAMES = {
  free: "trống",
  occupied: "có xe",
  reserved: "đặt trước",
}

export function isPaintTool(tool) {
  return tool === "lane" || tool === "wall"
}

export function clampToLot(setup, [x, y]) {
  return [
    Math.min(Math.max(x, 0), setup.map.width - 1),
    Math.min(Math.max(y, 0), setup.map.height - 1),
  ]
}

export function itemAt(setup, cell, options) {
  const slot = lotOf(setup.map).slotCovering(cell)
  if (slot) {
    const isGoal = setup.goal.kind === "slot" && setup.goal.slotId === slot.id
    if (options.canMoveGoal && isGoal) return { kind: "goal", slotId: slot.id }
    return setup.occupied.includes(slot.id)
      ? { kind: "parked-car", slotId: slot.id }
      : null
  }
  const robot = options.hasRobots ? robotAt(setup, cell) : null
  if (robot) return { kind: "robot", robotId: robot.id }
  const obstacle = setup.obstacles.find((item) => isSameCell(item.cell, cell))
  return obstacle
    ? { kind: "obstacle", obstacleKind: obstacle.kind, cell: obstacle.cell }
    : null
}

const DROP_REFUSAL = "Không thả vào đây được, hãy chọn chỗ đang trống."

export function dropItem(setup, item, cell) {
  const lot = lotOf(setup.map)
  const refused = { setup: null, refusal: DROP_REFUSAL }
  if (item.kind === "robot") return moveRobot(setup, item.robotId, cell)
  if (item.kind === "obstacle") {
    if (!lot.isDrivable(cell) || hasObstacle(setup, cell)) return refused
    return {
      refusal: null,
      setup: {
        ...setup,
        obstacles: [
          ...setup.obstacles.filter(
            (other) => !isSameCell(other.cell, item.cell)
          ),
          { cell, kind: item.obstacleKind },
        ],
      },
    }
  }
  const slot = lot.slotCovering(cell)
  if (!slot || slotStatus(setup, slot.id) !== "free") return refused
  if (item.kind === "goal") {
    return {
      refusal: null,
      setup: { ...setup, goal: { kind: "slot", slotId: slot.id } },
    }
  }
  const placed = setSlotStatus(setup, slot.id, "occupied")
  return placed.setup
    ? setSlotStatus(placed.setup, item.slotId, "free")
    : placed
}

export function canDrop(setup, item, cell) {
  return dropItem(setup, item, cell).setup !== null
}

function placeStart(setup, cell) {
  const lot = lotOf(setup.map)
  const slot = lot.slotCovering(cell)
  if (slot) {
    if (!setup.occupied.includes(slot.id)) {
      return {
        setup: null,
        refusal: "Chỉ chọn ô đang có xe làm điểm bắt đầu.",
      }
    }
    return {
      refusal: null,
      setup: {
        ...setup,
        start: { kind: "slot", slotId: slot.id },
        goal: { kind: "nearest-exit" },
      },
    }
  }
  const gate = lot.gateAt(nodeId(cell))
  if (gate?.role === "entry") {
    return {
      refusal: null,
      setup: { ...setup, start: { kind: "gate", gateId: gate.id } },
    }
  }
  return lot.isDrivable(cell) && !hasObstacle(setup, cell)
    ? { refusal: null, setup: { ...setup, start: { kind: "cell", cell } } }
    : {
        setup: null,
        refusal: "Điểm bắt đầu phải là đường đi, cổng vào hoặc một xe đang đỗ.",
      }
}

function placeGoal(setup, cell) {
  const lot = lotOf(setup.map)
  const slot = lot.slotCovering(cell)
  if (slot && slotStatus(setup, slot.id) === "free") {
    return {
      refusal: null,
      setup: { ...setup, goal: { kind: "slot", slotId: slot.id } },
    }
  }
  const gate = lot.gateAt(nodeId(cell))
  return gate?.role === "exit"
    ? {
        refusal: null,
        setup: { ...setup, goal: { kind: "gate", gateId: gate.id } },
      }
    : {
        setup: null,
        refusal: "Điểm đích phải là ô đỗ còn trống hoặc cổng ra.",
      }
}

export function applyTool(setup, tool, cell, laneStyle) {
  switch (tool) {
    case "select":
      return { setup, refusal: null }
    case "lane":
      return paintLane(setup, cell, laneStyle)
    case "wall":
      return paintWall(setup, cell)
    case "slot-free":
      return placeSlot(setup, cell, false)
    case "slot-taken":
      return placeSlot(setup, cell, true)
    case "robot":
      return toggleRobot(setup, cell)
    case "gate-entry":
      return toggleGate(setup, cell, "entry")
    case "gate-exit":
      return toggleGate(setup, cell, "exit")
    case "start":
      return placeStart(setup, cell)
    case "goal":
      return placeGoal(setup, cell)
    default:
      return toggleObstacle(setup, cell, tool)
  }
}

const LANE_NAMES = {
  ".": "Đường hai chiều",
  "=": "Lối hẹp",
  "<": "Đường một chiều sang trái",
  ">": "Đường một chiều sang phải",
  "^": "Đường một chiều đi lên",
  v: "Đường một chiều đi xuống",
  "#": "Đảo cỏ",
  W: "Tường",
}

const OBSTACLE_NAMES = {
  barrier: "Rào chắn",
  pedestrian: "Người đi bộ",
  "broken-car": "Xe hỏng",
}

export function describeCell(setup, cell) {
  const lot = lotOf(setup.map)
  const position = describePosition(cell)
  const slot = lot.slotCovering(cell)
  if (slot) {
    const status = SLOT_STATUS_NAMES[slotStatus(setup, slot.id)]
    return `${slot.id}: ô ${SLOT_KIND_NAMES[slot.kind].toLowerCase()}, ${status}`
  }
  const gate = lot.gateAt(nodeId(cell))
  if (gate) {
    const isClosed = setup.closedGates.includes(gate.id)
    return `Cổng ${gate.role === "entry" ? "vào" : "ra"} ${gate.id}${isClosed ? ", đang đóng" : ""}, ${position}`
  }
  const obstacle = setup.obstacles.find((item) => isSameCell(item.cell, cell))
  if (obstacle) return `${OBSTACLE_NAMES[obstacle.kind]}, ${position}`
  return `${LANE_NAMES[lot.symbolAt(cell) ?? ""] ?? "Ô"}, ${position}`
}
