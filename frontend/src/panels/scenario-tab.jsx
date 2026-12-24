import { Dices, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { describePosition } from "@/lot/layout"
import { createRandomSetup } from "@/lot/random-setup"
import { createSetup, SCENARIOS } from "@/lot/scenarios"
import { isMultiVehicle, resolveStart, usesGoalChoice } from "@/lot/setup"
import { ChoiceRow } from "@/panels/choice-row"
import { Field, InlineField, RangeField, SelectField } from "@/panels/fields"
import { GoalField } from "@/panels/goal-field"
import { LotThumbnail } from "@/scene/lot-thumbnail"

const PREVIEWS = Object.fromEntries(
  SCENARIOS.map((scenario) => [scenario.id, createSetup(scenario, "guide")])
)

function ScenarioRow({ scenario, isChosen, onChoose }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={isChosen}
      title={scenario.description}
      onClick={onChoose}
      className={cn(
        "grid grid-cols-[2.6rem_1fr] items-center gap-2 rounded-md p-1 pr-2 text-left transition-colors",
        isChosen ? "bg-taxi" : "bg-muted hover:bg-taxi-wash"
      )}
    >
      <LotThumbnail setup={PREVIEWS[scenario.id]} />
      <span className="min-w-0 leading-tight">
        <span className="block text-[13px] font-semibold">{scenario.name}</span>
        <span className="text-xs">{scenario.difficulty}</span>
      </span>
    </button>
  )
}

function StartField({ simulation }) {
  const { setup, edit } = simulation
  const { start } = setup
  const custom =
    start.kind === "cell"
      ? `Ô ${describePosition(start.cell)}`
      : start.kind === "slot"
        ? `Xe ở ${start.slotId}`
        : null
  const entries = setup.map.gates.filter(({ role }) => role === "entry")
  return (
    <InlineField label="Xuất phát">
      <SelectField
        label="Điểm xuất phát"
        value={start.kind === "gate" ? start.gateId : "custom"}
        options={[
          ...entries.map(({ id }) => ({ value: id, label: `Cổng ${id}` })),
          ...(custom ? [{ value: "custom", label: custom }] : []),
        ]}
        onChange={(value) => {
          if (value === "custom") return
          edit((current) => ({
            ...current,
            start: { kind: "gate", gateId: value },
          }))
        }}
      />
    </InlineField>
  )
}

function RerouteNote({ setup }) {
  const resolved = resolveStart(setup)
  if (!resolved?.isRerouted || setup.start.kind !== "gate") return null
  return (
    <p className="text-[13px] font-semibold text-caution">
      Cổng {setup.start.gateId} đang đóng, xe vào từ cổng {resolved.gateId}.
    </p>
  )
}

function GatesField({ simulation }) {
  const { setup, edit } = simulation
  return (
    <Field label="Bật tắt cổng">
      <div className="grid grid-cols-4 gap-1">
        {setup.map.gates.map(({ id, role }) => {
          const isClosed = setup.closedGates.includes(id)
          return (
            <button
              key={id}
              type="button"
              role="switch"
              aria-checked={!isClosed}
              aria-label={`Cổng ${role === "entry" ? "vào" : "ra"} ${id}`}
              onClick={() =>
                edit((current) => ({
                  ...current,
                  closedGates: isClosed
                    ? current.closedGates.filter((gateId) => gateId !== id)
                    : [...current.closedGates, id],
                }))
              }
              className={cn(
                "grid justify-items-center rounded-md py-1 text-white transition-colors",
                isClosed ? "bg-stop" : role === "entry" ? "bg-sign" : "bg-go"
              )}
            >
              <span className="text-lg leading-tight font-extrabold">{id}</span>
              <span className="text-xs leading-tight font-semibold">
                {isClosed ? "Đóng" : role === "entry" ? "Vào" : "Ra"}
              </span>
            </button>
          )
        })}
      </div>
    </Field>
  )
}

export function ScenarioTab({ simulation }) {
  const { functionId, scenarioId, setup, isEdited, title, edit } = simulation
  const hasGoalChoice = functionId !== null && usesGoalChoice(functionId)
  const hasStart = functionId !== null && !isMultiVehicle(functionId)

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="grid grid-cols-1 gap-1.5">
        <div className="flex min-h-7 items-center justify-between gap-2">
          <h2 className="truncate text-[15px] font-bold">
            {scenarioId ? "Kịch bản mẫu" : title}
          </h2>
          {isEdited && (
            <Button variant="outline" size="xs" onClick={simulation.resetSetup}>
              <RotateCcw />
              Đặt lại
            </Button>
          )}
        </div>
        <div
          role="radiogroup"
          aria-label="Kịch bản"
          className="grid grid-cols-1 gap-1"
        >
          {SCENARIOS.map((scenario) => (
            <ScenarioRow
              key={scenario.id}
              scenario={scenario}
              isChosen={scenario.id === scenarioId}
              onChoose={() => simulation.chooseScenario(scenario.id)}
            />
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const seed = Date.now() % 100000
            simulation.replaceSetup(
              createRandomSetup(setup.map, seed),
              `Ngẫu nhiên ${seed}`
            )
          }}
        >
          <Dices />
          Kịch bản ngẫu nhiên
        </Button>
      </div>

      {hasStart && (
        <div className="grid grid-cols-1 gap-1.5">
          <div className="grid grid-cols-1 gap-1.5">
            <StartField simulation={simulation} />
            {hasGoalChoice && (
              <InlineField label="Điểm đích">
                <GoalField
                  setup={setup}
                  onChange={(goal) => edit((current) => ({ ...current, goal }))}
                />
              </InlineField>
            )}
          </div>
          <RerouteNote setup={setup} />
        </div>
      )}
      {functionId === "arrange" && (
        <RangeField
          label="Số xe vào cùng lúc"
          value={setup.vehicleCount}
          min={2}
          max={8}
          onChange={(vehicleCount) =>
            edit((current) => ({ ...current, vehicleCount }))
          }
        />
      )}
      {functionId === "negotiate" && (
        <Field label="R2 tới lối hẹp">
          <ChoiceRow
            label="R2 tới lối hẹp"
            value={setup.rivalTiming}
            choices={[
              { value: "first", label: "Trước" },
              { value: "same", label: "Cùng lúc" },
              { value: "later", label: "Sau" },
            ]}
            onChange={(rivalTiming) =>
              edit((current) => ({ ...current, rivalTiming }))
            }
          />
        </Field>
      )}
      <GatesField simulation={simulation} />
    </div>
  )
}
