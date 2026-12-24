import { useState } from "react"
import { toast } from "sonner"

import { lotOf } from "@/lot/layout"

import { applyTool, dropItem, isPaintTool } from "@/scene/lot-editing"

export function useMapTools(setup, edit) {
  const [tool, setTool] = useState("select")
  const [laneStyle, setLaneStyle] = useState("both")
  const [selectedSlotId, setSelectedSlotId] = useState(null)
  const [picker, setPicker] = useState(null)
  const lot = lotOf(setup.map)

  function applyAt(cell, activeTool) {
    const result = applyTool(setup, activeTool, cell, laneStyle)
    if (result.refusal !== null) {
      toast(result.refusal)
      return
    }
    const { setup: next } = result
    edit(() => next)
    const slot = lotOf(next.map).slotCovering(cell)
    const showsForm =
      activeTool === "select" ||
      activeTool === "slot-free" ||
      activeTool === "slot-taken"
    setSelectedSlotId(showsForm ? (slot?.id ?? null) : null)
  }

  return {
    tool,
    laneStyle,
    selectedSlotId:
      selectedSlotId && lot.hasSlot(selectedSlotId) ? selectedSlotId : null,
    picker,
    isPainting: isPaintTool(tool),
    isLane: (cell) => lot.isDrivable(cell),
    chooseTool(next) {
      setTool(next)
      setPicker(null)
      setSelectedSlotId(null)
    },
    setLaneStyle,
    selectSlot: setSelectedSlotId,
    startPicking: setPicker,
    stopPicking: () => setPicker(null),
    applyAt,
    pickAt(cell) {
      if (!picker) return
      const refusal = picker.pick(cell)
      if (refusal) toast(refusal)
      else setPicker(null)
    },
    paint(cell, isContinuation) {
      const isRefused = applyTool(setup, tool, cell, laneStyle).refusal
      if (isRefused !== null) {
        if (!isContinuation) toast(isRefused)
        return
      }
      edit(
        (current) => applyTool(current, tool, cell, laneStyle).setup ?? current,
        {
          isContinuation,
        }
      )
    },
    drop(item, cell) {
      const result = dropItem(setup, item, cell)
      if (result.refusal !== null) toast(result.refusal)
      else edit(() => result.setup)
    },
  }
}
