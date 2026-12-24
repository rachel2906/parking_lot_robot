import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { freeSlots } from "@/lot/setup"

function toValue(goal) {
  if (goal.kind === "slot") return `slot:${goal.slotId}`
  if (goal.kind === "gate") return `gate:${goal.gateId}`
  return goal.kind
}

function toGoal(value) {
  if (value === "nearest-slot" || value === "nearest-exit") {
    return { kind: value }
  }
  const id = value.slice(5)
  return value.startsWith("gate:")
    ? { kind: "gate", gateId: id }
    : { kind: "slot", slotId: id }
}

export function GoalField({ setup, onChange }) {
  const slotIds = freeSlots(setup).map(({ id }) => id)
  const selectedSlot = setup.goal.kind === "slot" ? setup.goal.slotId : null
  const options =
    selectedSlot && !slotIds.includes(selectedSlot)
      ? [selectedSlot, ...slotIds]
      : slotIds
  const exits = setup.map.gates.filter(({ role }) => role === "exit")

  return (
    <Select
      value={toValue(setup.goal)}
      onValueChange={(value) => onChange(toGoal(value))}
    >
      <SelectTrigger
        size="sm"
        className="w-full min-w-0 gap-1 px-2 text-[13px] font-semibold [&>span]:truncate"
        aria-label="Điểm đích"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        <SelectGroup>
          <SelectItem value="nearest-slot">Ô gần nhất</SelectItem>
          <SelectItem value="nearest-exit">Cổng ra gần nhất</SelectItem>
          {exits.map(({ id }) => (
            <SelectItem key={id} value={`gate:${id}`}>
              Cổng ra {id}
            </SelectItem>
          ))}
        </SelectGroup>
        <SelectGroup>
          <SelectLabel>Ô đỗ còn trống</SelectLabel>
          {options.map((slotId) => (
            <SelectItem key={slotId} value={`slot:${slotId}`}>
              {slotId}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
