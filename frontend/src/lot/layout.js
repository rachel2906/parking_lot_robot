const LANE_SYMBOLS = ".=<>^v"

const HEADING_BY_SYMBOL = {
  "<": "W",
  ">": "E",
  "^": "N",
  v: "S",
}

export const SIZE_RANK = {
  small: 1,
  medium: 2,
  large: 3,
}

export function nodeId([x, y]) {
  return `${x},${y}`
}

export function cellOf(node) {
  const [x, y] = node.split(",").map(Number)
  return [x, y]
}

export function isSameCell(a, b) {
  return a[0] === b[0] && a[1] === b[1]
}

export function backOf({ mouth, opensTo }) {
  return [mouth[0] + (opensTo === "W" ? 1 : -1), mouth[1]]
}

export function accessOf(mouth, opensTo) {
  return [mouth[0] + (opensTo === "W" ? -1 : 1), mouth[1]]
}

export function isLaneSymbol(symbol) {
  return symbol !== undefined && LANE_SYMBOLS.includes(symbol)
}

export function describePosition(cell) {
  return `hàng ${cell[1] + 1}, cột ${cell[0] + 1}`
}

function indexLot(map) {
  const slotById = new Map(map.slots.map((slot) => [slot.id, slot]))
  const slotByMouth = new Map(
    map.slots.map((slot) => [nodeId(slot.mouth), slot])
  )
  const slotByCell = new Map(
    map.slots.flatMap((slot) => [
      [nodeId(slot.mouth), slot],
      [nodeId(backOf(slot)), slot],
    ])
  )
  const gateById = new Map(map.gates.map((gate) => [gate.id, gate]))
  const gateByNode = new Map(map.gates.map((gate) => [nodeId(gate.cell), gate]))
  const accessNodes = new Set(map.slots.map((slot) => nodeId(slot.access)))
  const cells = map.rows.flatMap((row, y) => Array.from(row, (_, x) => [x, y]))

  const symbolAt = ([x, y]) => map.rows[y]?.[x]

  function isAisleCell(cell) {
    const symbol = symbolAt(cell)
    if (!symbol || !isLaneSymbol(symbol)) return false
    return "v^=".includes(symbol) || accessNodes.has(nodeId(cell))
  }

  function aisleOf(slot) {
    const [x, y] = slot.access
    let top = y
    let bottom = y
    while (isAisleCell([x, top - 1])) top -= 1
    while (isAisleCell([x, bottom + 1])) bottom += 1
    const symbol = symbolAt(slot.access) ?? ""
    const partner = symbol === "^" ? "v" : symbol === "v" ? "^" : null
    const hasPartner = (side) =>
      partner !== null && symbolAt([x + side, y]) === partner
    const left = hasPartner(-1) ? x - 1 : x
    const right = hasPartner(1) ? x + 1 : x
    return {
      id: `${left},${top}`,
      x: left,
      y: top,
      width: right - left + 1,
      height: bottom - top + 1,
    }
  }

  return {
    map,
    width: map.width,
    height: map.height,
    slots: map.slots,
    gates: map.gates,
    cells,
    symbolAt,
    isDrivable: (cell) => isLaneSymbol(symbolAt(cell)),
    isNarrow: (cell) => symbolAt(cell) === "=",
    laneHeading: (cell) => HEADING_BY_SYMBOL[symbolAt(cell) ?? ""] ?? null,
    hasSlot: (slotId) => slotById.has(slotId),
    findSlot(slotId) {
      const slot = slotById.get(slotId)
      if (!slot) throw new Error(`Không có ô ${slotId}`)
      return slot
    },
    slotAtMouth: (node) => slotByMouth.get(node) ?? null,
    slotCovering: (cell) => slotByCell.get(nodeId(cell)) ?? null,
    findGate(gateId) {
      const gate = gateById.get(gateId)
      if (!gate) throw new Error(`Không có cổng ${gateId}`)
      return gate
    },
    gateAt: (node) => gateByNode.get(node) ?? null,
    gateSide: (gate) => (gate.cell[0] === 0 ? "W" : "E"),
    aisleOf,
  }
}

const indexedLots = new WeakMap()

export function lotOf(map) {
  const known = indexedLots.get(map)
  if (known) return known
  const lot = indexLot(map)
  indexedLots.set(map, lot)
  return lot
}
