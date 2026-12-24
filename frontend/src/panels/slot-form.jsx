import { Trash2 } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { lotOf } from "@/lot/layout"
import {
  removeSlot,
  renameSlot,
  setSlotStatus,
  slotStatus,
  updateSlot,
} from "@/lot/map-editing"

import { Field, SelectField } from "@/panels/fields"
import { SLOT_KIND_NAMES } from "@/scene/lot-editing"

export const SIZE_NAMES = {
  small: "Nhỏ",
  medium: "Vừa",
  large: "Lớn",
}

export const PRIORITY_NAMES = {
  1: "Thấp",
  2: "Vừa",
  3: "Cao",
}

export const SIZE_OPTIONS = ["small", "medium", "large"].map((value) => ({
  value,
  label: SIZE_NAMES[value],
}))

export const PRIORITY_OPTIONS = [1, 2, 3].map((value) => ({
  value: String(value),
  label: PRIORITY_NAMES[value],
}))

const KIND_OPTIONS = ["standard", "large", "vip", "ev"].map((value) => ({
  value,
  label: SLOT_KIND_NAMES[value],
}))

const STATUS_OPTIONS = [
  { value: "free", label: "Trống" },
  { value: "occupied", label: "Đã có xe" },
  { value: "reserved", label: "Đặt trước" },
]

function CodeInput({ slotId, onRename }) {
  const [draft, setDraft] = useState(slotId)
  return (
    <Input
      aria-label="Mã ô đỗ"
      value={draft}
      maxLength={5}
      className="h-8 px-2.5 text-[13px] font-semibold uppercase md:text-[13px]"
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => onRename(draft)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur()
      }}
    />
  )
}

export function SlotForm({ setup, slotId, edit, onSelect }) {
  const slot = lotOf(setup.map).findSlot(slotId)

  return (
    <section
      aria-label={`Thuộc tính ô ${slotId}`}
      className="grid grid-cols-1 gap-2 rounded-md border-2 border-taxi p-2"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold">Ô đỗ {slotId}</h3>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Xóa ô ${slotId}`}
          title="Xóa ô đỗ"
          onClick={() => {
            edit((current) => removeSlot(current, slotId))
            onSelect(null)
          }}
        >
          <Trash2 />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
        <Field label="Mã">
          <CodeInput
            key={slotId}
            slotId={slotId}
            onRename={(code) => {
              const result = renameSlot(setup, slotId, code)
              if (result.refusal !== null) {
                toast(result.refusal)
                return
              }
              edit(() => result.setup)
              onSelect(code.trim().toUpperCase())
            }}
          />
        </Field>
        <Field label="Loại">
          <SelectField
            label="Loại ô"
            value={slot.kind}
            options={KIND_OPTIONS}
            onChange={(kind) =>
              edit((current) => updateSlot(current, slotId, { kind: kind }))
            }
          />
        </Field>
        <Field label="Trạng thái">
          <SelectField
            label="Trạng thái ô"
            value={slotStatus(setup, slotId)}
            options={STATUS_OPTIONS}
            onChange={(status) => {
              const result = setSlotStatus(setup, slotId, status)
              if (result.refusal !== null) toast(result.refusal)
              else edit(() => result.setup)
            }}
          />
        </Field>
        <Field label="Xe tối đa">
          <SelectField
            label="Kích thước xe tối đa"
            value={slot.maxSize}
            options={SIZE_OPTIONS}
            onChange={(maxSize) =>
              edit((current) =>
                updateSlot(current, slotId, {
                  maxSize: maxSize,
                })
              )
            }
          />
        </Field>
        <Field label="Mức ưu tiên">
          <SelectField
            label="Mức ưu tiên của ô"
            value={String(slot.priority)}
            options={PRIORITY_OPTIONS}
            onChange={(priority) =>
              edit((current) =>
                updateSlot(current, slotId, {
                  priority: Number(priority),
                })
              )
            }
          />
        </Field>
      </div>
    </section>
  )
}
