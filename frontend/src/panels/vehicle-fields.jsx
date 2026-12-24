import { VEHICLE_TYPE_NAMES } from "@/lot/vehicles"
import { Field, SelectField } from "@/panels/fields"
import { PRIORITY_OPTIONS, SIZE_OPTIONS } from "@/panels/slot-form"

const TYPE_OPTIONS = Object.entries(VEHICLE_TYPE_NAMES).map(
  ([value, label]) => ({ value, label })
)

const SIZE_BY_TYPE = {
  sedan: "medium",
  hatchback: "small",
  taxi: "medium",
  pickup: "large",
  van: "large",
}

export function VehicleFields({ vehicle, gates, onChange }) {
  const exits = gates.filter(({ role }) => role === "exit")
  return (
    <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
      <Field label="Loại xe">
        <SelectField
          label="Loại xe"
          value={vehicle.type}
          options={TYPE_OPTIONS}
          onChange={(value) => {
            const type = value
            onChange({ type, size: SIZE_BY_TYPE[type] })
          }}
        />
      </Field>
      <Field label="Kích thước">
        <SelectField
          label="Kích thước xe"
          value={vehicle.size}
          options={SIZE_OPTIONS}
          onChange={(size) => onChange({ size: size })}
        />
      </Field>
      <Field label="Ưu tiên">
        <SelectField
          label="Mức ưu tiên của xe"
          value={String(vehicle.priority)}
          options={PRIORITY_OPTIONS}
          onChange={(priority) => onChange({ priority: Number(priority) })}
        />
      </Field>
      <Field label="Cổng ra">
        <SelectField
          label="Cổng ra mong muốn"
          value={vehicle.exitGateId ?? "any"}
          options={[
            { value: "any", label: "Bất kỳ" },
            ...exits.map(({ id }) => ({ value: id, label: `Cổng ${id}` })),
          ]}
          onChange={(value) =>
            onChange({ exitGateId: value === "any" ? null : value })
          }
        />
      </Field>
      <label className="col-span-2 flex items-center gap-2 text-[13px] font-semibold">
        <input
          type="checkbox"
          className="size-4 accent-(--sign)"
          checked={vehicle.needsCharging}
          onChange={(event) =>
            onChange({ needsCharging: event.target.checked })
          }
        />
        Cần sạc điện
      </label>
    </div>
  )
}
