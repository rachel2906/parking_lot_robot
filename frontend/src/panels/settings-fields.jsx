import { HEURISTIC_NAMES } from "@/algorithms/settings"
import { ChoiceRow } from "@/panels/choice-row"
import { Field, RangeField } from "@/panels/fields"

const HEURISTIC_CHOICES = Object.entries(HEURISTIC_NAMES).map(
  ([value, label]) => ({ value: value, label })
)

const decimal = (value) =>
  value.toLocaleString("vi-VN", { maximumFractionDigits: 2 })

export function HeuristicField({ settings, onChange }) {
  return (
    <Field label="Heuristic" term="heuristic">
      <ChoiceRow
        label="Heuristic"
        value={settings.heuristic}
        choices={HEURISTIC_CHOICES}
        onChange={(heuristic) => onChange({ heuristic })}
      />
    </Field>
  )
}

export function NarrowCostField({ settings, onChange }) {
  return (
    <RangeField
      label="Chi phí ô lối hẹp"
      term="narrowCost"
      value={settings.narrowCost}
      min={1}
      max={8}
      onChange={(narrowCost) => onChange({ narrowCost })}
    />
  )
}

export function SettingsFields({ functionId, algorithm, settings, onChange }) {
  const usesHeuristic = functionId === "guide" || functionId === "adapt"
  const shared = { settings, onChange }

  return (
    <div className="grid grid-cols-1 gap-2.5">
      {usesHeuristic && <HeuristicField {...shared} />}
      {algorithm === "a-star" && (
        <>
          <RangeField
            label="Trọng số heuristic"
            term="weight"
            value={settings.heuristicWeight}
            min={0}
            max={3}
            step={0.25}
            format={decimal}
            onChange={(heuristicWeight) => onChange({ heuristicWeight })}
          />
          {settings.heuristicWeight > 1 && (
            <p className="text-[13px] font-semibold text-caution">
              Trọng số lớn hơn 1: đường tìm được có thể không rẻ nhất.
            </p>
          )}
        </>
      )}
      {functionId === "arrange" && (
        <RangeField
          label="Phạt dồn lối"
          term="jamPenalty"
          value={settings.jamPenalty}
          min={0}
          max={30}
          onChange={(jamPenalty) => onChange({ jamPenalty })}
        />
      )}
      {algorithm === "simulated-annealing" && (
        <>
          <RangeField
            label="Nhiệt độ ban đầu"
            term="temperature"
            value={settings.startTemperature}
            min={1}
            max={60}
            onChange={(startTemperature) => onChange({ startTemperature })}
          />
          <RangeField
            label="Hệ số làm nguội"
            term="cooling"
            value={settings.cooling}
            min={0.8}
            max={0.99}
            step={0.01}
            format={decimal}
            onChange={(cooling) => onChange({ cooling })}
          />
          <RangeField
            label="Số vòng thử"
            term="iterations"
            value={settings.iterations}
            min={20}
            max={600}
            step={20}
            onChange={(iterations) => onChange({ iterations })}
          />
        </>
      )}
      {functionId === "adapt" && (
        <RangeField
          label="Tầm cảm biến"
          term="sensor"
          value={settings.sensorRadius}
          min={1}
          max={8}
          onChange={(sensorRadius) => onChange({ sensorRadius })}
        />
      )}
      {functionId === "negotiate" && (
        <RangeField
          label="Số nước nhìn trước"
          term="depth"
          value={settings.searchDepth}
          min={2}
          max={12}
          onChange={(searchDepth) => onChange({ searchDepth })}
        />
      )}
      {functionId !== "negotiate" && <NarrowCostField {...shared} />}
    </div>
  )
}
