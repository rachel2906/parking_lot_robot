import { X } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { describeNeeds } from "@/lot/vehicle-rules"
import { createVehicle } from "@/lot/vehicles"
import { ChoiceRow } from "@/panels/choice-row"
import { EmptyNote, Field, SelectField } from "@/panels/fields"
import { PRIORITY_OPTIONS } from "@/panels/slot-form"

import { VehicleFields } from "@/panels/vehicle-fields"
import { isSlotTaken } from "@/robots/state"
import { describeTask } from "@/robots/tasks"

const AUTO = "auto"

const STATUS = {
  queued: { label: "Chờ", style: "bg-input text-foreground" },
  active: { label: "Đang làm", style: "bg-sign text-white" },
  done: { label: "Xong", style: "bg-go text-white" },
  failed: { label: "Không làm được", style: "bg-stop text-white" },
  cancelled: { label: "Đã hủy", style: "bg-asphalt text-white" },
}

function listLeavable(state) {
  const claimed = new Set(
    state.tasks.flatMap(({ kind, status, slotId }) =>
      kind === "leave" && (status === "queued" || status === "active")
        ? (slotId ?? [])
        : []
    )
  )
  const parked = state.vehicles.flatMap(({ place }) =>
    place.kind === "slot" ? place.slotId : []
  )
  return [...new Set([...state.occupied, ...parked])]
    .filter((slotId) => !claimed.has(slotId))
    .sort()
}

function nextVehicleId(state) {
  const highest = state.vehicles.reduce(
    (best, { id }) => Math.max(best, Number(id.slice(1)) || 0),
    0
  )
  return `V${highest + 1}`
}

function TaskForm({ state, actions, tools }) {
  const [kind, setKind] = useState("park")
  const [robotId, setRobotId] = useState(AUTO)
  const [priority, setPriority] = useState(2)
  const [gateId, setGateId] = useState(null)
  const [slotId, setSlotId] = useState(AUTO)
  const [leavingId, setLeavingId] = useState(null)
  const [vehicle, setVehicle] = useState(() => createVehicle("V0"))
  const entries = state.map.gates.filter(({ role }) => role === "entry")
  const freeIds = state.map.slots
    .filter(({ id }) => !isSlotTaken(state, id))
    .map(({ id }) => id)
  const leavable = listLeavable(state)
  const pick = (ids, chosen) =>
    chosen && ids.includes(chosen) ? chosen : (ids[0] ?? "")
  const activeGate = pick(
    entries.map(({ id }) => id),
    gateId
  )
  const activeSlot = freeIds.includes(slotId) ? slotId : AUTO
  const activeLeaving = pick(leavable, leavingId)
  const robotIds = state.robots.map(({ id }) => id)
  const activeRobot = robotIds.includes(robotId) ? robotId : AUTO
  const id = nextVehicleId(state)

  const base = {
    kind,
    priority,
    robotId: activeRobot === AUTO ? null : activeRobot,
    gateId: null,
    slotId: null,
    target: null,
    vehicle: null,
  }

  function submit() {
    if (kind === "park") {
      actions.addTask({
        ...base,
        gateId: activeGate,
        slotId: activeSlot === AUTO ? null : activeSlot,
        vehicle: { ...vehicle, id },
      })
      setSlotId(AUTO)
      return
    }
    if (kind === "leave") {
      actions.addTask({
        ...base,
        slotId: activeLeaving,
        vehicle: createVehicle(id),
      })
      return
    }
    tools.startPicking({
      label: "Bấm vào đường đi làm điểm đến",
      pick(cell) {
        const isLane = tools.isLane(cell)
        if (!isLane) return "Điểm đến phải nằm trên đường đi."
        actions.addTask({ ...base, target: cell })
        return null
      },
    })
  }

  const isUnavailable =
    (kind === "park" && !activeGate) || (kind === "leave" && !activeLeaving)

  return (
    <div className="grid grid-cols-1 gap-2">
      <ChoiceRow
        label="Loại nhiệm vụ"
        value={kind}
        choices={[
          { value: "park", label: "Đỗ xe" },
          { value: "leave", label: "Đưa ra" },
          { value: "move", label: "Di chuyển" },
        ]}
        onChange={setKind}
      />
      {kind === "park" && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Xe chờ ở">
              <SelectField
                label="Cổng vào"
                value={activeGate}
                options={entries.map((gate) => ({
                  value: gate.id,
                  label: `Cổng ${gate.id}`,
                }))}
                onChange={setGateId}
              />
            </Field>
            <Field label="Ô đỗ">
              <SelectField
                label="Ô đỗ"
                value={activeSlot}
                options={[
                  { value: AUTO, label: "Tự chọn" },
                  ...freeIds.map((value) => ({ value, label: value })),
                ]}
                onChange={setSlotId}
              />
            </Field>
          </div>
          <details className="rounded-md bg-secondary px-2 py-1.5 text-[13px]">
            <summary className="cursor-pointer font-semibold">
              Xe {id}: {describeNeeds({ ...vehicle, id })}
            </summary>
            <div className="pt-2">
              <VehicleFields
                vehicle={{ ...vehicle, id }}
                gates={state.map.gates}
                onChange={(change) =>
                  setVehicle((current) => ({ ...current, ...change }))
                }
              />
            </div>
          </details>
        </>
      )}
      {kind === "leave" && (
        <Field label="Xe đang đỗ ở">
          <SelectField
            label="Xe cần đưa ra"
            value={activeLeaving}
            options={leavable.map((value) => ({ value, label: value }))}
            onChange={setLeavingId}
          />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Field label="Robot">
          <SelectField
            label="Robot nhận việc"
            value={activeRobot}
            options={[
              { value: AUTO, label: "Tự phân công" },
              ...robotIds.map((value) => ({ value, label: value })),
            ]}
            onChange={setRobotId}
          />
        </Field>
        <Field label="Ưu tiên">
          <SelectField
            label="Mức ưu tiên nhiệm vụ"
            value={String(priority)}
            options={PRIORITY_OPTIONS}
            onChange={(value) => setPriority(Number(value))}
          />
        </Field>
      </div>
      <Button className="font-bold" disabled={isUnavailable} onClick={submit}>
        {kind === "move" ? "Chọn điểm đến" : "Giao việc"}
      </Button>
    </div>
  )
}

function TaskRow({ task, onCancel }) {
  const status = STATUS[task.status]
  const isOpen = task.status === "queued" || task.status === "active"
  return (
    <li className="grid grid-cols-[1fr_auto] items-start gap-1 rounded-md bg-secondary p-2 text-[13px] leading-snug">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5">
          <strong className="font-bold">{task.id}</strong>
          <span
            className={cn(
              "rounded-sm px-1.5 py-0.5 text-xs leading-tight font-bold",
              status.style
            )}
          >
            {status.label}
          </span>
          {task.robotId && (
            <span className="font-semibold">{task.robotId}</span>
          )}
        </p>
        <p className="font-semibold">{describeTask(task)}</p>
        <p className="text-muted-foreground">{task.note}</p>
      </div>
      {isOpen && (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Hủy ${task.id}`}
          title="Hủy nhiệm vụ"
          onClick={onCancel}
        >
          <X />
        </Button>
      )}
    </li>
  )
}

const ORDER = {
  active: 0,
  queued: 1,
  failed: 2,
  cancelled: 3,
  done: 4,
}

export function TaskTab({ state, actions, tools }) {
  const tasks = [...state.tasks].sort(
    (a, b) => ORDER[a.status] - ORDER[b.status]
  )
  return (
    <div className="grid grid-cols-1 gap-3">
      <TaskForm state={state} actions={actions} tools={tools} />
      {tasks.length === 0 ? (
        <EmptyNote>Chưa có nhiệm vụ nào.</EmptyNote>
      ) : (
        <ul aria-label="Danh sách nhiệm vụ" className="grid grid-cols-1 gap-1">
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              onCancel={() => actions.cancelTask(task.id)}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
