import { CircleCheck, MapPin, Plus, TriangleAlert } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { MAX_ROBOTS } from "@/lot/map-editing"
import { AlgorithmSetup, ResultView } from "@/panels/algorithm-panel"
import { ChoiceRow } from "@/panels/choice-row"
import { EventLog } from "@/panels/event-log"
import { EmptyNote, Field, RangeField } from "@/panels/fields"
import { PanelTabs } from "@/panels/panel-tabs"
import { StatGrid } from "@/panels/result-details"
import { RobotCard } from "@/panels/robot-card"
import { HeuristicField, NarrowCostField } from "@/panels/settings-fields"
import { TaskTab } from "@/panels/task-tab"

import { describeFleet } from "@/robots/fleet-frame"

import { createFleetActions } from "@/robots/fleet-actions"

import { formatMs } from "@/simulation/frame"

function FleetVerdict({ state }) {
  const hasOpenTask = state.tasks.some(
    ({ status }) =>
      status === "queued" || status === "active" || status === "failed"
  )
  const isGood = state.isSettled && !hasOpenTask
  const isBad = state.isSettled && hasOpenTask
  const Icon = isGood ? CircleCheck : TriangleAlert
  return (
    <p
      role="status"
      className={cn(
        "flex gap-2 rounded-md p-2.5 leading-snug font-bold",
        isGood
          ? "bg-go text-white"
          : isBad
            ? "bg-stop text-white"
            : "bg-secondary"
      )}
    >
      {state.isSettled && <Icon className="mt-0.5 size-5 shrink-0" />}
      {describeFleet(state)}
    </p>
  )
}

function CoordinationGuide() {
  return (
    <details className="rounded-md bg-secondary px-2.5 py-2 text-[13px] leading-snug">
      <summary className="cursor-pointer font-semibold">
        Các robot nhường nhau thế nào
      </summary>
      <ol className="mt-2 grid list-decimal gap-1 pl-4 text-muted-foreground">
        <li>Mỗi robot tính đường ngắn nhất cho nhiệm vụ của mình.</li>
        <li>
          Hệ thống dò trước 40 nhịp để tìm hai robot sẽ vào cùng ô hoặc đối đầu.
        </li>
        <li>
          Robot có nhiệm vụ ưu tiên thấp hơn phải chờ, né hoặc đi đường khác.
        </li>
        <li>
          Robot chỉ được vào một ô khi ô đó đã trống từ nhịp trước, nên không
          bao giờ trùng ô.
        </li>
      </ol>
    </details>
  )
}

function FleetSettings({
  choices,
  settings,
  onChoicesChange,
  onSettingsChange,
}) {
  const shared = { settings, onChange: onSettingsChange }
  return (
    <div className="grid grid-cols-1 gap-3">
      <Field label="Tính đường bằng" term="replanner">
        <ChoiceRow
          label="Thuật toán tính đường"
          value={choices.replanner}
          choices={[
            { value: "replan-a-star", label: "A*" },
            { value: "d-star-lite", label: "D* Lite" },
            { value: "online-lrta", label: "LRTA*" },
          ]}
          onChange={(replanner) => onChoicesChange({ replanner })}
        />
      </Field>
      <Field label="Phân xử lối hẹp" term="arbitration">
        <ChoiceRow
          label="Cách phân xử lối hẹp"
          value={choices.arbitration}
          choices={[
            { value: "priority", label: "Ưu tiên" },
            { value: "minimax", label: "Minimax" },
            { value: "alpha-beta", label: "Alpha-Beta" },
          ]}
          onChange={(arbitration) => onChoicesChange({ arbitration })}
        />
      </Field>
      {choices.arbitration !== "priority" && (
        <RangeField
          label="Số nước nhìn trước"
          term="depth"
          value={settings.searchDepth}
          min={2}
          max={12}
          onChange={(searchDepth) => onSettingsChange({ searchDepth })}
        />
      )}
      <HeuristicField {...shared} />
      <NarrowCostField {...shared} />
      <CoordinationGuide />
    </div>
  )
}

export function RobotManager({
  simulation,
  fleet,
  tools,
  remoteAlgorithms,
  selectedRobotId,
  tab,
  onTabChange,
  onSelectRobot,
  onCompare,
}) {
  const { state } = fleet
  const actions = createFleetActions(simulation, fleet)
  const [duelTab, setDuelTab] = useState("algorithm")
  const isFull = state.robots.length >= MAX_ROBOTS

  const header = (
    <div className="grid grid-cols-1 gap-2 p-2.5 pb-2">
      <h2 className="text-base leading-tight font-bold">Robot Manager</h2>
      <ChoiceRow
        label="Chế độ Robot Manager"
        value={simulation.robotMode}
        choices={[
          { value: "fleet", label: "Đội robot" },
          { value: "duel", label: "Đấu trí lối hẹp" },
        ]}
        onChange={(mode) => simulation.chooseView("robots", mode)}
      />
    </div>
  )

  if (simulation.robotMode === "duel") {
    return (
      <PanelTabs
        label="Đấu trí lối hẹp"
        header={header}
        value={duelTab}
        onChange={setDuelTab}
        tabs={[
          {
            value: "algorithm",
            label: "Thuật toán",
            content: (
              <AlgorithmSetup
                simulation={simulation}
                remoteAlgorithms={remoteAlgorithms}
              />
            ),
          },
          {
            value: "result",
            label: "Kết quả",
            content: (
              <ResultView simulation={simulation} onCompare={onCompare} />
            ),
          },
        ]}
      />
    )
  }

  const robotList = (
    <div className="grid grid-cols-1 gap-2">
      <div className="grid grid-cols-2 gap-1.5">
        <Button
          size="sm"
          className="font-bold"
          disabled={isFull}
          onClick={() => {
            const refusal = actions.addRobot()
            if (refusal) toast(refusal)
          }}
        >
          <Plus />
          Thêm robot
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={isFull}
          onClick={() =>
            tools.startPicking({
              label: "Bấm vào đường đi để đặt robot mới",
              pick: (cell) => actions.addRobot(cell),
            })
          }
        >
          <MapPin />
          Chọn chỗ đặt
        </Button>
      </div>
      {state.robots.length === 0 ? (
        <EmptyNote>Chưa có robot nào. Bấm Thêm robot để bắt đầu.</EmptyNote>
      ) : (
        <ul aria-label="Danh sách robot" className="grid grid-cols-1 gap-1.5">
          {state.robots.map((robot) => (
            <RobotCard
              key={robot.id}
              state={state}
              robot={robot}
              actions={actions}
              isSelected={robot.id === selectedRobotId}
              onSelect={() =>
                onSelectRobot(robot.id === selectedRobotId ? null : robot.id)
              }
              onMove={() =>
                tools.startPicking({
                  label: `Bấm vào vị trí mới của ${robot.id}`,
                  pick: (cell) => actions.moveRobot(robot.id, cell),
                })
              }
            />
          ))}
        </ul>
      )}
    </div>
  )

  return (
    <PanelTabs
      label="Robot Manager"
      header={header}
      value={tab}
      onChange={onTabChange}
      tabs={[
        { value: "robots", label: "Robot", content: robotList },
        {
          value: "tasks",
          label: "Nhiệm vụ",
          content: <TaskTab state={state} actions={actions} tools={tools} />,
        },
        {
          value: "settings",
          label: "Thiết lập",
          content: (
            <FleetSettings
              choices={simulation.fleetChoices}
              settings={simulation.settings}
              onChoicesChange={simulation.changeFleetChoices}
              onSettingsChange={simulation.changeSettings}
            />
          ),
        },
        {
          value: "result",
          label: "Kết quả",
          content: (
            <div className="grid grid-cols-1 gap-3.5">
              <FleetVerdict state={state} />
              <StatGrid stats={fleet.frame.stats} />
              <p className="flex items-baseline justify-between border-y py-2 text-[13px]">
                Thời gian tính toán
                <strong className="text-base tabular-nums">
                  {formatMs(fleet.computeMs)}
                </strong>
              </p>
              <EventLog events={state.events} unit="nhịp" />
            </div>
          ),
        },
      ]}
    />
  )
}
