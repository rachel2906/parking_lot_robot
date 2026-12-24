export const CELL_PX = 40
export const VIEW_MARGIN_X = 76
export const VIEW_MARGIN_Y = 40

export function centerPx(value) {
  return (value + 0.5) * CELL_PX
}

export function slotRect(slot) {
  const left = slot.opensTo === "W" ? slot.mouth[0] : slot.mouth[0] - 1
  return {
    x: left * CELL_PX,
    y: slot.mouth[1] * CELL_PX,
    width: CELL_PX * 2,
    height: CELL_PX,
  }
}

export function cellRect([x, y]) {
  return { x: x * CELL_PX, y: y * CELL_PX, width: CELL_PX, height: CELL_PX }
}
