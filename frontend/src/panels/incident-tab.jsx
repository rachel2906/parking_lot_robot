import {
  Bot,
  Construction,
  DoorClosed,
  PersonStanding,
  SquareParkingOff,
  Trash2,
  TrafficCone,
  Users,
} from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { describeIncident, INCIDENT_NAMES } from "@/lot/incident-text"
import { lotOf } from "@/lot/layout"

import { ChoiceRow } from "@/panels/choice-row"
import { EmptyNote, Field, RangeField, SelectField } from "@/panels/fields"

const ICONS = {
  barrier: TrafficCone,
  pedestrian: PersonStanding,
  "broken-car": Construction,
  "gate-closed": DoorClosed,
  "slot-taken": SquareParkingOff,
  "robot-down": Bot,
  "narrow-duel": Users,
}

const ROUTE_KINDS = [
  "barrier",
  "pedestrian",
  "broken-car",
  "gate-closed",
  "slot-taken",
]
const TEAM_KINDS = [...ROUTE_KINDS, "robot-down", "narrow-duel"]

function isObstacleKind(kind) {
  return kind === "barrier" || kind === "pedestrian" || kind === "broken-car"
}

function nextIncidentId(incidents) {
  const highest = incidents.reduce(
    (best, { id }) => Math.max(best, Number(id.slice(1)) || 0),
    0
  )
  return `I${highest + 1}`
}

export function IncidentTab({ setup, context, tools, onAdd, onRemove }) {
  const isTeam = context.mode === "team"
  const kinds = isTeam ? TEAM_KINDS : ROUTE_KINDS
  const [chosenKind, setKind] = useState("barrier")
  const [place, setPlace] = useState("ahead")
  const [timing, setTiming] = useState("now")
  const [laterStep, setLaterStep] = useState(12)
  const [duration, setDuration] = useState(12)
  const [gateId, setGateId] = useState(null)
  const [slotId, setSlotId] = useState(null)
  const [robotId, setRobotId] = useState(null)
  const kind = kinds.includes(chosenKind) ? chosenKind : "barrier"
  const lot = lotOf(setup.map)
  const at = timing === "now" ? context.now + 1 : laterStep
  const gates = setup.map.gates.filter(({ id }) => {
    return !setup.closedGates.includes(id)
  })
  const freeSlots = setup.map.slots.filter(({ id }) => {
    return !setup.occupied.includes(id)
  })
  const pickFrom = (ids, chosen, likely) =>
    [chosen, likely].find((id) => id !== null && ids.includes(id)) ??
    ids[0] ??
    ""
  const activeGate = pickFrom(
    gates.map(({ id }) => id),
    gateId,
    context.likelyGateId
  )
  const activeSlot = pickFrom(
    freeSlots.map(({ id }) => id),
    slotId,
    context.likelySlotId
  )
  const activeRobot = pickFrom(context.robotIds, robotId, null)
  const hasDuration = isTeam && (kind === "pedestrian" || kind === "robot-down")

  function submit() {
    const base = {
      id: nextIncidentId(setup.incidents),
      kind,
      at,
      ...(hasDuration ? { duration } : {}),
    }
    if (kind === "gate-closed") return onAdd({ ...base, gateId: activeGate })
    if (kind === "slot-taken") return onAdd({ ...base, slotId: activeSlot })
    if (kind === "robot-down") return onAdd({ ...base, robotId: activeRobot })
    if (kind === "narrow-duel") return onAdd(base)
    if (place === "map") {
      tools.startPicking({
        label: `Bấm vào đường đi để đặt: ${INCIDENT_NAMES[kind].toLowerCase()}`,
        pick(cell) {
          if (!lot.isDrivable(cell)) return "Sự cố này phải nằm trên đường đi."
          onAdd({ ...base, cell })
          return null
        },
      })
      return
    }
    const cell = context.findCellAhead(at)
    if (cell) onAdd({ ...base, cell })
    else {
      toast(
        "Không robot nào còn đoạn đường phía trước. Hãy chọn vị trí trên bản đồ."
      )
    }
  }

  const listed = setup.incidents.filter((item) => kinds.includes(item.kind))
  const isUnavailable =
    (kind === "gate-closed" && !activeGate) ||
    (kind === "slot-taken" && !activeSlot) ||
    (kind === "robot-down" && !activeRobot)

  return (
    <div className="grid grid-cols-1 gap-3">
      <div
        role="radiogroup"
        aria-label="Loại sự cố"
        className="grid grid-cols-2 gap-1"
      >
        {kinds.map((option) => {
          const Icon = ICONS[option]
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={option === kind}
              onClick={() => setKind(option)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2 py-2 text-left text-[13px] leading-tight font-semibold transition-colors",
                option === "narrow-duel" && "col-span-2",
                option === kind ? "bg-taxi" : "bg-muted hover:bg-taxi-wash"
              )}
            >
              <Icon className="size-4.5 shrink-0" />
              {INCIDENT_NAMES[option]}
            </button>
          )
        })}
      </div>

      {isObstacleKind(kind) && (
        <Field label="Ở đâu">
          <ChoiceRow
            label="Vị trí sự cố"
            value={place}
            choices={[
              { value: "ahead", label: "Trước robot" },
              { value: "map", label: "Tự chọn" },
            ]}
            onChange={setPlace}
          />
        </Field>
      )}
      {kind === "gate-closed" && (
        <Field label="Cổng nào">
          <SelectField
            label="Cổng bị đóng"
            value={activeGate}
            options={gates.map(({ id, role }) => ({
              value: id,
              label: `Cổng ${role === "entry" ? "vào" : "ra"} ${id}`,
            }))}
            onChange={setGateId}
          />
        </Field>
      )}
      {kind === "slot-taken" && (
        <Field label="Ô nào">
          <SelectField
            label="Ô bị chiếm"
            value={activeSlot}
            options={freeSlots.map(({ id }) => ({ value: id, label: id }))}
            onChange={setSlotId}
          />
        </Field>
      )}
      {kind === "robot-down" && context.robotIds.length > 0 && (
        <Field label="Robot nào">
          <SelectField
            label="Robot ngừng hoạt động"
            value={activeRobot}
            options={context.robotIds.map((id) => ({ value: id, label: id }))}
            onChange={setRobotId}
          />
        </Field>
      )}

      <Field label="Khi nào">
        <ChoiceRow
          label="Thời điểm"
          value={timing}
          choices={[
            { value: "now", label: "Ngay" },
            { value: "later", label: `Hẹn ${context.unit}` },
          ]}
          onChange={setTiming}
        />
      </Field>
      {timing === "later" && (
        <RangeField
          label={`Phát sinh ở ${context.unit}`}
          value={laterStep}
          min={1}
          max={80}
          onChange={setLaterStep}
        />
      )}
      {hasDuration && (
        <RangeField
          label={`Kéo dài (${context.unit})`}
          value={duration}
          min={4}
          max={40}
          onChange={setDuration}
        />
      )}
      <Button className="font-bold" disabled={isUnavailable} onClick={submit}>
        Tạo sự cố
      </Button>

      {listed.length === 0 ? (
        <EmptyNote>
          Chưa có sự cố nào. Bấm Start rồi tạo sự cố để xem robot phản ứng.
        </EmptyNote>
      ) : (
        <ul aria-label="Sự cố đã tạo" className="grid grid-cols-1 gap-1">
          {listed.map((incident) => {
            const Icon = ICONS[incident.kind]
            return (
              <li
                key={incident.id}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-md bg-secondary py-1 pr-1 pl-2 text-[13px] leading-tight"
              >
                <Icon className="size-4" />
                <span>
                  <span className="block font-semibold">
                    {describeIncident(incident)}
                  </span>
                  <span className="text-muted-foreground">
                    {context.unit} {incident.at}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Xóa sự cố ${describeIncident(incident)}`}
                  onClick={() => onRemove(incident.id)}
                >
                  <Trash2 />
                </Button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
