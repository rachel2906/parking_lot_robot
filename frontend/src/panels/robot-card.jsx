import { Move, Pause, Play, Trash2, Wrench, X } from "lucide-react"
import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"
import { cellOf, describePosition, lotOf, nodeId } from "@/lot/layout"
import { Hint } from "@/panels/fields"
import { PRIORITY_NAMES } from "@/panels/slot-form"
import { findTask } from "@/robots/state"
import { goalOf } from "@/robots/routes"
import { describeTask } from "@/robots/tasks"

const STATUS_NAMES = {
  idle: "Idle",
  moving: "Moving",
  waiting: "Waiting",
  completed: "Completed",
  error: "Error",
}

const STATUS_STYLE = {
  idle: "bg-input text-foreground",
  moving: "bg-sign text-white",
  waiting: "bg-frontier text-foreground",
  completed: "bg-go text-white",
  error: "bg-stop text-white",
}

export function describeSpot(state, node) {
  const lot = lotOf(state.map)
  const gate = lot.gateAt(node)
  if (gate) return `Cổng ${gate.id}`
  const text = describePosition(cellOf(node))
  return text[0].toUpperCase() + text.slice(1)
}

function describeGoal(state, robot) {
  const task = findTask(state, robot.taskId)
  if (!task) return "Chưa có"
  if (task.kind === "move" && task.target) {
    return describeSpot(state, nodeId(task.target))
  }
  if (robot.stage === "deliver" && task.kind === "park" && !task.isCancelling) {
    return task.slotId ?? "Chưa có"
  }
  const target = goalOf(state, robot)?.target
  if (robot.stage === "fetch" && task.kind === "leave") return task.slotId
  return target ? describeSpot(state, target) : "Chưa có"
}

function describeRoute(route) {
  const cells = route.filter((node, index) => node !== route[index - 1])
  if (cells.length < 2) return "Đang đứng yên"
  const shown = cells.slice(1, 6).map((node) => {
    const [x, y] = cellOf(node)
    return `(${y + 1}, ${x + 1})`
  })
  const rest = cells.length - 1 - shown.length
  return `${shown.join(" ")}${rest > 0 ? ` và ${rest} ô nữa` : ""}`
}

function CardAction({ icon: Icon, label, onClick }) {
  return (
    <Hint text={label}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="grid size-8 place-items-center rounded-md border bg-background transition-colors hover:bg-taxi-wash"
      >
        <Icon className="size-4" />
      </button>
    </Hint>
  )
}

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[4.2rem_minmax(0,1fr)] gap-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  )
}

function PriorityChoice({ label, value, onChange }) {
  return (
    <span role="radiogroup" aria-label={label} className="flex gap-1">
      {[1, 2, 3].map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === value}
          onClick={() => onChange(option)}
          className={cn(
            "rounded-sm px-2 text-[13px] leading-5 transition-colors",
            option === value
              ? "bg-taxi font-bold"
              : "bg-background text-muted-foreground hover:bg-taxi-wash"
          )}
        >
          {PRIORITY_NAMES[option]}
        </button>
      ))}
    </span>
  )
}

export function RobotCard({
  state,
  robot,
  isSelected,
  actions,
  onSelect,
  onMove,
}) {
  const cardRef = useRef(null)
  const task = findTask(state, robot.taskId)
  const priority = task?.priority ?? robot.priority

  useEffect(() => {
    if (isSelected) cardRef.current?.scrollIntoView({ block: "nearest" })
  }, [isSelected])

  return (
    <li
      ref={cardRef}
      className={cn(
        "grid grid-cols-1 gap-1.5 rounded-md border-2 bg-secondary p-2 text-[13px] leading-snug",
        isSelected ? "border-taxi" : "border-transparent"
      )}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        onClick={onSelect}
        className="flex items-center gap-2 rounded-sm text-left"
      >
        <span
          className="grid h-6 min-w-8 place-items-center rounded-sm border-2 bg-background px-1 text-sm leading-none font-extrabold"
          style={{ borderColor: robot.accent }}
        >
          {robot.id}
        </span>
        <span
          className={cn(
            "rounded-sm px-1.5 py-0.5 text-xs leading-tight font-bold",
            STATUS_STYLE[robot.status]
          )}
        >
          {STATUS_NAMES[robot.status]}
        </span>
        <span className="min-w-0 flex-1 truncate text-right text-muted-foreground">
          {robot.note}
        </span>
      </button>
      <dl className="grid grid-cols-1 gap-0.5">
        <Row label="Vị trí">{describeSpot(state, robot.node)}</Row>
        <Row label="Đích">{describeGoal(state, robot)}</Row>
        <Row label="Nhiệm vụ">
          {task ? `${task.id}: ${describeTask(task)}` : "Chưa có"}
        </Row>
        <Row label="Đường đi">{describeRoute(robot.route)}</Row>
        <Row label="Ưu tiên">
          <PriorityChoice
            label={`Mức ưu tiên của ${robot.id}`}
            value={priority}
            onChange={(value) => actions.setPriority(robot.id, value)}
          />
        </Row>
      </dl>
      <div className="flex items-center gap-1">
        {robot.isDown ? (
          <CardAction
            icon={Wrench}
            label={`Sửa ${robot.id} ngay`}
            onClick={() => actions.repair(robot.id)}
          />
        ) : (
          <CardAction
            icon={robot.isPaused ? Play : Pause}
            label={
              robot.isPaused
                ? `Cho ${robot.id} chạy tiếp`
                : `Tạm dừng ${robot.id}`
            }
            onClick={() => actions.setPaused(robot.id, !robot.isPaused)}
          />
        )}
        <CardAction
          icon={Move}
          label={`Di chuyển ${robot.id} tới vị trí mới`}
          onClick={onMove}
        />
        {task && (
          <CardAction
            icon={X}
            label={`Hủy nhiệm vụ ${task.id}`}
            onClick={() => actions.cancelTask(task.id)}
          />
        )}
        <CardAction
          icon={Trash2}
          label={`Xóa ${robot.id}`}
          onClick={() => actions.removeRobot(robot.id)}
        />
      </div>
    </li>
  )
}
