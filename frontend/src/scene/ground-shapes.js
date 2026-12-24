import { nodeId } from "@/lot/layout"

export function groupCells(lot, symbol) {
  const used = new Set()
  const isOpen = (cell) =>
    lot.symbolAt(cell) === symbol && !used.has(nodeId(cell))
  return lot.cells.flatMap((cell) => {
    if (!isOpen(cell)) return []
    const [x, y] = cell
    let width = 1
    while (isOpen([x + width, y])) width += 1
    let height = 1
    const isRowOpen = (row) =>
      Array.from({ length: width }, (_, offset) => offset).every((offset) =>
        isOpen([x + offset, row])
      )
    while (isRowOpen(y + height)) height += 1
    for (let row = y; row < y + height; row++) {
      for (let column = x; column < x + width; column++) {
        used.add(nodeId([column, row]))
      }
    }
    return [{ x, y, width, height }]
  })
}

function listRuns(lot, [dx, dy], matches) {
  return lot.cells.flatMap((cell) => {
    if (!matches(cell) || matches([cell[0] - dx, cell[1] - dy])) return []
    let length = 1
    while (matches([cell[0] + dx * length, cell[1] + dy * length])) length += 1
    return [{ cell, length }]
  })
}

export function listLaneArrows(lot) {
  const plans = [
    { heading: "W", step: [1, 0], isForward: false },
    { heading: "E", step: [1, 0], isForward: true },
    { heading: "S", step: [0, 1], isForward: true },
    { heading: "N", step: [0, 1], isForward: true },
  ]
  return plans.flatMap(({ heading, step, isForward }) =>
    listRuns(lot, step, (cell) => lot.laneHeading(cell) === heading).map(
      ({ cell, length }) => {
        const offset = isForward
          ? Math.ceil((length - 1) / 2)
          : Math.floor((length - 1) / 2)
        return {
          heading,
          cell: [cell[0] + step[0] * offset, cell[1] + step[1] * offset],
        }
      }
    )
  )
}

export function listCenterLines(lot) {
  const isHorizontalPair = ([x, y]) => {
    const above = lot.laneHeading([x, y])
    const below = lot.laneHeading([x, y + 1])
    return (above === "W" && below === "E") || (above === "E" && below === "W")
  }
  const isVerticalPair = ([x, y]) => {
    const left = lot.laneHeading([x, y])
    const right = lot.laneHeading([x + 1, y])
    return (left === "S" && right === "N") || (left === "N" && right === "S")
  }
  return [
    ...listRuns(lot, [1, 0], isHorizontalPair).map(({ cell, length }) => ({
      x1: cell[0],
      y1: cell[1] + 1,
      x2: cell[0] + length,
      y2: cell[1] + 1,
    })),
    ...listRuns(lot, [0, 1], isVerticalPair).map(({ cell, length }) => ({
      x1: cell[0] + 1,
      y1: cell[1],
      x2: cell[0] + 1,
      y2: cell[1] + length,
    })),
  ]
}

export function listNarrowEdges(lot) {
  const isEdge = (cell, [dx, dy]) =>
    lot.isNarrow(cell) && !lot.isDrivable([cell[0] + dx, cell[1] + dy])
  const sides = [
    { side: [0, -1], along: [1, 0], offset: [0, 0] },
    { side: [0, 1], along: [1, 0], offset: [0, 1] },
    { side: [-1, 0], along: [0, 1], offset: [0, 0] },
    { side: [1, 0], along: [0, 1], offset: [1, 0] },
  ]
  return sides.flatMap(({ side, along, offset }) =>
    listRuns(lot, along, (cell) => isEdge(cell, side)).map(
      ({ cell, length }) => {
        const x = cell[0] + offset[0] - side[0] * 0.09
        const y = cell[1] + offset[1] - side[1] * 0.09
        return {
          x1: x,
          y1: y,
          x2: x + along[0] * length,
          y2: y + along[1] * length,
        }
      }
    )
  )
}

export function gateRoadOf(lot, gate) {
  const [x, y] = gate.cell
  const isRoadRow = (row) => lot.symbolAt([x, row]) === "."
  const isUpper = y < lot.height / 2
  const partner = isRoadRow(y - 1) ? y - 1 : isRoadRow(y + 1) ? y + 1 : null
  const isSharedRow =
    partner !== null && lot.gateAt(nodeId([x, partner])) === null
  return {
    gate,
    side: lot.gateSide(gate),
    top: isSharedRow ? Math.min(y, partner) : y,
    rows: isSharedRow ? 2 : 1,
    isUpper,
  }
}
