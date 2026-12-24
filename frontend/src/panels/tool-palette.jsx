import { MousePointer2 } from "lucide-react"

import { cn } from "@/lib/utils"

import { CarArt } from "@/scene/car-art"

import { ObstacleArt } from "@/scene/obstacles-layer"
import { RobotArt } from "@/scene/robot-art"

const GOAL_ART = (
  <g transform="translate(0 16)">
    <path
      d="M0 0 C-5 -10 -14 -15 -14 -24 A14 14 0 0 1 14 -24 C14 -15 5 -10 0 0 Z"
      fill="#2fd3ff"
      stroke="#2b303a"
      strokeWidth={3}
    />
    <circle cy={-24} r={5.5} fill="#2b303a" />
  </g>
)

function GateArt({ color, isInward }) {
  return (
    <g>
      <rect x={-19} y={-15} width={38} height={30} rx={6} fill={color} />
      <path
        transform={isInward ? undefined : "scale(-1 1)"}
        d="M-11 -3 H1 V-9 L12 0 L1 9 V3 H-11 Z"
        fill="#ffffff"
      />
    </g>
  )
}

const LANE_ART = (
  <g>
    <rect x={-26} y={-15} width={52} height={30} rx={3} fill="#3a404b" />
    <path
      d="M-20 0 H20"
      stroke="#ffffff"
      strokeWidth={3}
      strokeDasharray="8 6"
    />
  </g>
)

const FREE_SLOT_ART = (
  <g>
    <rect x={-27} y={-14} width={54} height={28} rx={3} fill="#3a404b" />
    <rect
      x={-22}
      y={-10}
      width={44}
      height={20}
      rx={2}
      fill="#6fe07f"
      fillOpacity={0.45}
    />
    <path
      d="M-24 -11 H24 V11 H-24"
      fill="none"
      stroke="#ffffff"
      strokeWidth={2.5}
    />
  </g>
)

const WALL_ART = (
  <g>
    <rect x={-24} y={-13} width={48} height={26} rx={3} fill="#9aa1ad" />
    <rect x={-19} y={-8} width={38} height={16} rx={2} fill="#c3c8d0" />
  </g>
)

const TOOLS = [
  { tool: "lane", label: "Đường đi", art: LANE_ART },
  { tool: "slot-free", label: "Ô trống", art: FREE_SLOT_ART },
  {
    tool: "slot-taken",
    label: "Ô có xe",
    art: <CarArt look={{ body: "sedan", paint: "red" }} />,
  },
  { tool: "wall", label: "Tường", art: WALL_ART },
  { tool: "barrier", label: "Rào chắn", art: <ObstacleArt kind="barrier" /> },
  {
    tool: "pedestrian",
    label: "Người đi bộ",
    art: <ObstacleArt kind="pedestrian" />,
  },
  {
    tool: "broken-car",
    label: "Xe hỏng",
    art: <ObstacleArt kind="broken-car" />,
  },
  {
    tool: "gate-entry",
    label: "Cổng vào",
    art: <GateArt color="var(--sign)" isInward />,
  },
  {
    tool: "gate-exit",
    label: "Cổng ra",
    art: <GateArt color="var(--go)" isInward />,
  },
]

const ROBOT_ART = (
  <g transform="scale(1.25)">
    <RobotArt accent="var(--robot-1)" />
  </g>
)

function ToolButton({ option, isChosen, onChoose }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isChosen}
      onClick={onChoose}
      className={cn(
        "flex flex-col items-center gap-0.5 rounded-md px-0.5 pt-1.5 pb-1 text-xs leading-tight font-semibold transition-colors",
        isChosen ? "bg-taxi" : "bg-muted hover:bg-taxi-wash"
      )}
    >
      <svg viewBox="-34 -20 68 40" className="h-6 w-11" aria-hidden>
        {option.art}
      </svg>
      {option.label}
    </button>
  )
}

export function ToolPalette({ tool, robotTool, canPlaceGoal, onChange }) {
  const options = [
    ...TOOLS,
    ...(robotTool
      ? [{ tool: robotTool, label: "Vị trí robot", art: ROBOT_ART }]
      : []),
    ...(canPlaceGoal
      ? [{ tool: "goal", label: "Điểm đích", art: GOAL_ART }]
      : []),
  ]
  return (
    <div
      role="radiogroup"
      aria-label="Công cụ sửa bản đồ"
      className="grid grid-cols-3 gap-1"
    >
      <button
        type="button"
        role="radio"
        aria-checked={tool === "select"}
        onClick={() => onChange("select")}
        className={cn(
          "flex flex-col items-center gap-0.5 rounded-md px-0.5 pt-1.5 pb-1 text-xs leading-tight font-semibold transition-colors",
          tool === "select" ? "bg-taxi" : "bg-muted hover:bg-taxi-wash"
        )}
      >
        <MousePointer2 className="h-6 w-6 p-0.5" />
        Chọn, kéo
      </button>
      {options.map((option) => (
        <ToolButton
          key={option.tool}
          option={option}
          isChosen={option.tool === tool}
          onChoose={() => onChange(option.tool)}
        />
      ))}
    </div>
  )
}

const LANES = [
  {
    style: "both",
    label: "Hai chiều",
    path: "M-11 0 L-5 -6 V-2 H5 V-6 L11 0 L5 6 V2 H-5 V6 Z",
  },
  { style: "narrow", label: "Lối hẹp", path: "M-9 -7 H9 M-9 7 H9" },
  {
    style: "W",
    label: "Sang trái",
    path: "M10 -2 H-1 V-7 L-10 0 L-1 7 V2 H10 Z",
  },
  {
    style: "E",
    label: "Sang phải",
    path: "M-10 -2 H1 V-7 L10 0 L1 7 V2 H-10 Z",
  },
  { style: "N", label: "Đi lên", path: "M-2 10 V-1 H-7 L0 -10 L7 -1 H2 V10 Z" },
  {
    style: "S",
    label: "Đi xuống",
    path: "M-2 -10 V1 H-7 L0 10 L7 1 H2 V-10 Z",
  },
]

export function LaneStyleRow({ value, onChange }) {
  return (
    <div
      role="radiogroup"
      aria-label="Kiểu đường"
      className="grid grid-cols-6 gap-1"
    >
      {LANES.map(({ style, label, path }) => (
        <button
          key={style}
          type="button"
          role="radio"
          aria-checked={style === value}
          aria-label={label}
          title={label}
          onClick={() => onChange(style)}
          className={cn(
            "grid h-8 place-items-center rounded-md transition-colors",
            style === value
              ? "bg-taxi text-foreground"
              : "bg-asphalt text-white hover:bg-asphalt-deep"
          )}
        >
          <svg viewBox="-13 -13 26 26" className="size-5" aria-hidden>
            <path
              d={path}
              fill={style === "narrow" ? "none" : "currentColor"}
              stroke={style === "narrow" ? "currentColor" : "none"}
              strokeWidth={2.6}
              strokeDasharray={style === "narrow" ? "5 3" : undefined}
            />
          </svg>
        </button>
      ))}
    </div>
  )
}
