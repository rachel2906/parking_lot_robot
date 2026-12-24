const PAINTS = {
  red: { base: "#f0455a", light: "#ff7a87", edge: "#c62c42" },
  orange: { base: "#ff8a2e", light: "#ffb16b", edge: "#d96a12" },
  yellow: { base: "#ffd62e", light: "#ffea83", edge: "#dcae00" },
  green: { base: "#53b848", light: "#8bdc7d", edge: "#378f2e" },
  blue: { base: "#1c86de", light: "#56adf7", edge: "#0f63ac" },
  sky: { base: "#a9cffb", light: "#ddebff", edge: "#78abe6" },
  silver: { base: "#d3dadd", light: "#f2f5f6", edge: "#a7b2b7" },
  slate: { base: "#6d8098", light: "#93a6bc", edge: "#516177" },
}

const GLASS = "#38414f"
const GLASS_LIGHT = "#4c5870"

const BODY_PLANS = {
  sedan: {
    outline:
      "M-26 -13 Q-31 -12.5 -31 -7 V7 Q-31 12.5 -26 13 L-4 13.6 L17 13 Q30 12 31 4 V-4 Q30 -12 17 -13 L-4 -13.6 Z",
    shade: "M-31 0 V7 Q-31 12.5 -26 13 L-4 13.6 L17 13 Q30 12 31 4 V0 Z",
    roof: { x: -13, width: 17 },
    mirrorX: 7,
  },
  hatchback: {
    outline:
      "M-22 -13 Q-28 -11 -28 -5 V5 Q-28 11 -22 13 L14 13 Q27 11.5 28 4 V-4 Q27 -11.5 14 -13 Z",
    shade: "M-28 0 V5 Q-28 11 -22 13 L14 13 Q27 11.5 28 4 V0 Z",
    roof: { x: -15, width: 18 },
    mirrorX: 6,
  },
  taxi: {
    outline:
      "M-26 -13 Q-31 -12.5 -31 -7 V7 Q-31 12.5 -26 13 L-4 13.6 L17 13 Q30 12 31 4 V-4 Q30 -12 17 -13 L-4 -13.6 Z",
    shade: "M-31 0 V7 Q-31 12.5 -26 13 L-4 13.6 L17 13 Q30 12 31 4 V0 Z",
    roof: { x: -13, width: 17 },
    mirrorX: 7,
  },
  pickup: {
    outline: "M-31 -13.5 H16 Q30 -12.5 31.5 -4 V4 Q30 12.5 16 13.5 H-31 Z",
    shade: "M-31 0 V13.5 H16 Q30 12.5 31.5 4 V0 Z",
    roof: { x: -7, width: 11 },
    mirrorX: 8,
  },
  van: {
    outline: "M-32 -13.5 H22 Q31 -11 32 -4 V4 Q31 11 22 13.5 H-32 Z",
    shade: "M-32 0 V13.5 H22 Q31 11 32 4 V0 Z",
    roof: { x: -30, width: 38 },
    mirrorX: 13,
  },
}

function Windshield({ x, lean }) {
  return (
    <>
      <path
        d={`M${x} -9.5 L${x + lean} -11 Q${x + lean + 3} 0 ${x + lean} 11 L${x} 9.5 Q${x + 2} 0 ${x} -9.5 Z`}
        fill={GLASS}
      />
      <path
        d={`M${x} -9.5 L${x + lean} -11 Q${x + lean + 2.4} -5 ${x + lean + 2.4} 0 H${x + 1.6} Q${x + 1.6} -5 ${x} -9.5 Z`}
        fill={GLASS_LIGHT}
      />
    </>
  )
}

function RearWindow({ x }) {
  return (
    <path
      d={`M${x} -9 Q${x - 5} -9 ${x - 6} -6 V6 Q${x - 5} 9 ${x} 9 Q${x - 1.6} 0 ${x} -9 Z`}
      fill={GLASS}
    />
  )
}

function CargoBed({ edge }) {
  return (
    <g>
      <rect x={-29} y={-11} width={20} height={22} rx={1.5} fill="#77869a" />
      {[-8, -4, 0, 4, 8].map((y) => (
        <rect
          key={y}
          x={-28}
          y={y - 0.8}
          width={18}
          height={1.6}
          fill="#5f6d80"
        />
      ))}
      <rect x={-22} y={-13} width={6} height={4} rx={1} fill={edge} />
      <rect x={-22} y={9} width={6} height={4} rx={1} fill={edge} />
    </g>
  )
}

function RoofDetail({ body }) {
  if (body === "taxi") {
    return (
      <g>
        <rect x={-7} y={-5} width={4} height={10} rx={1.5} fill="#ffffff" />
        {[-3, 0, 3].map((y, index) => (
          <rect
            key={y}
            x={index % 2 === 0 ? 21 : 24}
            y={y - 1.5}
            width={3}
            height={3}
            fill={GLASS}
          />
        ))}
      </g>
    )
  }
  if (body === "van") {
    return (
      <g fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.4}>
        <path d="M-26 -7 H-8 M-26 -4 H-8 M-26 4 H-8 M-26 7 H-8" />
      </g>
    )
  }
  if (body === "hatchback") {
    return (
      <rect x={-8} y={-4.5} width={6} height={9} rx={1.5} fill={GLASS_LIGHT} />
    )
  }
  return null
}

export function CarArt({ look }) {
  const { base, light, edge } = PAINTS[look.paint]
  const plan = BODY_PLANS[look.body]
  const roofEnd = plan.roof.x + plan.roof.width

  return (
    <g>
      <path
        d={`M${plan.mirrorX} -12.5 l3 -3.6 l2.4 0.6 l-1 3.4 Z M${plan.mirrorX} 12.5 l3 3.6 l2.4 -0.6 l-1 -3.4 Z`}
        fill={edge}
      />
      <path d={plan.outline} fill={base} />
      <path d={plan.shade} fill={edge} fillOpacity={0.35} />
      {look.body === "pickup" && <CargoBed edge={edge} />}
      <path
        d={`M${plan.roof.x - 1} -11.8 H${roofEnd + 3} L${roofEnd - 1} -9.6 H${plan.roof.x + 2} Z M${plan.roof.x - 1} 11.8 H${roofEnd + 3} L${roofEnd - 1} 9.6 H${plan.roof.x + 2} Z`}
        fill={GLASS_LIGHT}
      />
      <rect
        x={plan.roof.x}
        y={-9}
        width={plan.roof.width}
        height={18}
        rx={3}
        fill={light}
      />
      <rect
        x={plan.roof.x}
        y={0}
        width={plan.roof.width}
        height={9}
        rx={3}
        fill={edge}
        fillOpacity={0.12}
      />
      <Windshield x={roofEnd} lean={7} />
      {look.body !== "pickup" && look.body !== "van" && (
        <RearWindow x={plan.roof.x} />
      )}
      <RoofDetail body={look.body} />
      <path
        d="M23 -11.2 Q28.5 -9.5 29.4 -5.6 Q26 -7 23 -11.2 Z M23 11.2 Q28.5 9.5 29.4 5.6 Q26 7 23 11.2 Z"
        fill="#fdfbe4"
      />
      <path
        d="M-30 -10.4 h2.4 v4.6 h-2.6 Z M-30 10.4 h2.4 v-4.6 h-2.6 Z"
        fill="#e02235"
      />
    </g>
  )
}
