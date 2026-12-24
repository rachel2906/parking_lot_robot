import {
  Dices,
  Eraser,
  FolderOpen,
  House,
  Redo2,
  Save,
  Scaling,
  Undo2,
} from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { buildLayout, DEFAULT_LAYOUT, LAYOUT_LIMITS } from "@/lot/map-builder"
import { clearObjects } from "@/lot/map-editing"
import { createRandomMapSetup, createRandomSetup } from "@/lot/random-setup"
import { isMultiVehicle, usesGoalChoice } from "@/lot/setup"
import { EmptyNote, Hint, RangeField } from "@/panels/fields"
import { MapLibraryDialog } from "@/panels/map-library-dialog"
import { SlotForm } from "@/panels/slot-form"
import { LaneStyleRow, ToolPalette } from "@/panels/tool-palette"

const TOOL_TIPS = {
  select: "Bấm một ô đỗ để sửa thuộc tính. Kéo xe, vật cản, robot để dời chỗ.",
  lane: "Bấm hoặc kéo để vẽ đường.",
  wall: "Bấm hoặc kéo để xây tường.",
  "slot-free": "Bấm ô cạnh đường đi để tạo ô đỗ dài 2 ô.",
  "slot-taken": "Bấm để đặt xe, bấm lần nữa để bỏ xe ra.",
  "gate-entry": "Cổng đặt trên đường đi ở mép trái hoặc phải.",
  "gate-exit": "Cổng đặt trên đường đi ở mép trái hoặc phải.",
  robot: "Bấm đường đi để thêm robot, bấm robot để bỏ.",
  start: "Bấm nơi robot R1 bắt đầu: đường đi, cổng vào hoặc xe đang đỗ.",
  goal: "Bấm ô trống hoặc cổng ra.",
}

function IconAction({ icon: Icon, label, isDisabled = false, onClick }) {
  return (
    <Hint text={label}>
      <Button
        variant="outline"
        size="icon-sm"
        className="w-full"
        aria-label={label}
        disabled={isDisabled}
        onClick={onClick}
      >
        <Icon />
      </Button>
    </Hint>
  )
}

function SizeForm({ simulation }) {
  const [options, setOptions] = useState(DEFAULT_LAYOUT)
  const change = (part) => setOptions((current) => ({ ...current, ...part }))
  const width = options.blocks * 6 + 2
  const height = options.upperRows + options.lowerRows + 6
  return (
    <section
      aria-label="Kích thước bản đồ"
      className="grid grid-cols-1 gap-1.5 rounded-md bg-secondary p-2"
    >
      <RangeField
        label="Số cụm dãy đỗ"
        value={options.blocks}
        {...LAYOUT_LIMITS.blocks}
        onChange={(blocks) =>
          change({
            blocks,
            narrowAisle: Math.min(blocks - 1, 2),
            narrowRoadBlock: Math.min(blocks - 1, 1),
          })
        }
      />
      <RangeField
        label="Hàng nửa trên"
        value={options.upperRows}
        {...LAYOUT_LIMITS.rows}
        onChange={(upperRows) => change({ upperRows })}
      />
      <RangeField
        label="Hàng nửa dưới"
        value={options.lowerRows}
        {...LAYOUT_LIMITS.rows}
        onChange={(lowerRows) => change({ lowerRows })}
      />
      <Button
        size="sm"
        onClick={() => {
          const name = `Bản đồ ${width} × ${height}`
          const seed = width * 100 + height
          simulation.replaceSetup(
            createRandomSetup(buildLayout({ ...options, name }), seed),
            name
          )
        }}
      >
        Dựng bản đồ {width} × {height}
      </Button>
    </section>
  )
}

export function MapTab({ simulation, tools }) {
  const { functionId, setup, edit } = simulation
  const [isSizing, setIsSizing] = useState(false)
  const [libraryMode, setLibraryMode] = useState(null)
  const hasGoalChoice = functionId !== null && usesGoalChoice(functionId)
  const robotTool =
    functionId === null
      ? "robot"
      : hasGoalChoice && !isMultiVehicle(functionId)
        ? "start"
        : null
  const tip = TOOL_TIPS[tools.tool]

  return (
    <div className="grid grid-cols-1 gap-2.5">
      <div className="grid grid-cols-4 gap-1">
        <IconAction
          icon={Undo2}
          label="Hoàn tác"
          isDisabled={!simulation.canUndo}
          onClick={simulation.undo}
        />
        <IconAction
          icon={Redo2}
          label="Làm lại"
          isDisabled={!simulation.canRedo}
          onClick={simulation.redo}
        />
        <IconAction
          icon={Eraser}
          label="Xóa mọi xe, vật cản, robot và nhiệm vụ đã đặt"
          onClick={() => {
            tools.selectSlot(null)
            edit(clearObjects)
          }}
        />
        <IconAction
          icon={House}
          label="Về bản đồ mặc định"
          onClick={() => {
            tools.selectSlot(null)
            simulation.chooseScenario(simulation.scenarioId ?? "open")
          }}
        />
        <IconAction
          icon={Save}
          label="Lưu bản đồ"
          onClick={() => setLibraryMode("save")}
        />
        <IconAction
          icon={FolderOpen}
          label="Mở bản đồ đã lưu"
          onClick={() => setLibraryMode("open")}
        />
        <IconAction
          icon={Dices}
          label="Tạo bản đồ ngẫu nhiên"
          onClick={() => {
            const seed = Date.now() % 100000
            const next = createRandomMapSetup(seed)
            tools.selectSlot(null)
            simulation.replaceSetup(next, next.map.name)
          }}
        />
        <IconAction
          icon={Scaling}
          label="Đổi kích thước bản đồ"
          onClick={() => setIsSizing((current) => !current)}
        />
      </div>
      {isSizing && <SizeForm simulation={simulation} />}
      <ToolPalette
        tool={tools.tool}
        robotTool={robotTool}
        canPlaceGoal={hasGoalChoice}
        onChange={tools.chooseTool}
      />
      {tools.tool === "lane" && (
        <LaneStyleRow value={tools.laneStyle} onChange={tools.setLaneStyle} />
      )}
      {tools.selectedSlotId ? (
        <SlotForm
          setup={setup}
          slotId={tools.selectedSlotId}
          edit={edit}
          onSelect={tools.selectSlot}
        />
      ) : (
        tip && <EmptyNote>{tip}</EmptyNote>
      )}
      <MapLibraryDialog
        mode={libraryMode}
        simulation={simulation}
        onClose={() => setLibraryMode(null)}
      />
    </div>
  )
}
