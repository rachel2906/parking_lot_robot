import { accessOf } from "@/lot/layout"

export const DEFAULT_LAYOUT = {
  name: "Bản đồ mặc định",
  blocks: 3,
  upperRows: 5,
  lowerRows: 5,
  narrowRoadBlock: 1,
  narrowAisle: 2,
}

export const LAYOUT_LIMITS = {
  blocks: { min: 2, max: 4 },
  rows: { min: 3, max: 7 },
}

const SIZE_BY_KIND = {
  standard: "medium",
  ev: "medium",
  vip: "medium",
  large: "large",
}

export function createSlot(id, mouth, opensTo, kind) {
  return {
    id,
    mouth,
    access: accessOf(mouth, opensTo),
    opensTo,
    kind,
    maxSize: SIZE_BY_KIND[kind],
    priority: kind === "vip" ? 3 : 1,
  }
}

export function slotCode(number) {
  return `P${String(number).padStart(2, "0")}`
}

function roadRow(blocks, symbol, special) {
  const segments = Array.from({ length: blocks }, (_, block) =>
    special?.block === block ? special.fill : symbol.repeat(4)
  )
  return `..${segments.join("..")}..`
}

function slotRow({ blocks, narrowAisle }, isLower) {
  let row = "v^"
  for (let block = 0; block < blocks; block++) {
    const isIsland = isLower && narrowAisle === block
    const isBeforeNarrow = isLower && narrowAisle === block + 1
    row += isIsland ? "##xP" : "PxxP"
    row += isBeforeNarrow ? "=#" : "v^"
  }
  return row
}

function listSlots(rows, options) {
  const { blocks, upperRows } = options
  const lowerStart = upperRows + 4
  const mouths = []
  for (let x = 0; x < rows[0].length; x++) {
    for (let y = 0; y < rows.length; y++) {
      if (rows[y][x] === "P") mouths.push([x, y])
    }
  }
  const lastColumn = blocks * 6 - 1

  function kindAt([x, y]) {
    const isLower = y >= lowerStart
    if (x === 2 && isLower) return "large"
    if (x === 8 && !isLower) return "ev"
    if (x === lastColumn) {
      if (y < 5) return "vip"
      if (y >= rows.length - 5) return "vip"
    }
    return "standard"
  }

  return mouths.map((mouth, index) => {
    const [x, y] = mouth
    const opensTo = rows[y][x + 1] === "x" ? "W" : "E"
    return createSlot(slotCode(index + 1), mouth, opensTo, kindAt(mouth))
  })
}

export function buildLayout(options) {
  const { blocks, upperRows, lowerRows, narrowRoadBlock } = options
  const special = (fill) =>
    narrowRoadBlock === null ? null : { block: narrowRoadBlock, fill }
  const rows = [
    roadRow(blocks, "<", null),
    roadRow(blocks, ">", null),
    ...Array.from({ length: upperRows }, () => slotRow(options, false)),
    roadRow(blocks, "<", special("====")),
    roadRow(blocks, ">", special("####")),
    ...Array.from({ length: lowerRows }, () => slotRow(options, true)),
    roadRow(blocks, "<", null),
    roadRow(blocks, ">", null),
  ]
  const width = rows[0].length
  const height = rows.length
  const gates = [
    { id: "A", role: "entry", cell: [0, 1] },
    { id: "B", role: "entry", cell: [0, height - 1] },
    { id: "C", role: "exit", cell: [width - 1, 1] },
    { id: "D", role: "exit", cell: [width - 1, height - 1] },
  ]
  return {
    name: options.name,
    width,
    height,
    rows,
    slots: listSlots(rows, options),
    gates,
  }
}

export const DEFAULT_MAP = buildLayout(DEFAULT_LAYOUT)
