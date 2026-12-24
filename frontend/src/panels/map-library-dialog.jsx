import { Download, FileUp, Trash2 } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  deleteSavedMap,
  downloadText,
  listSavedMaps,
  parseMapFile,
  saveMap,
} from "@/lot/map-library"
import { EmptyNote } from "@/panels/fields"
import { LotThumbnail } from "@/scene/lot-thumbnail"

function SaveForm({ simulation, onClose }) {
  const [name, setName] = useState(simulation.title)
  const trimmed = name.trim()
  return (
    <form
      className="grid grid-cols-1 gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (!trimmed) return
        const isKept = saveMap(trimmed, simulation.setup)
        toast(
          isKept
            ? `Đã lưu bản đồ "${trimmed}"`
            : `Trình duyệt chặn lưu trữ, "${trimmed}" chỉ giữ tới khi đóng trang`
        )
        onClose()
      }}
    >
      <Input
        aria-label="Tên bản đồ"
        value={name}
        maxLength={60}
        onChange={(event) => setName(event.target.value)}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={!trimmed}
          onClick={() => {
            const file = {
              name: trimmed,
              savedAt: new Date().toISOString(),
              setup: simulation.setup,
            }
            downloadText(
              "ban-do-bai-xe.json",
              JSON.stringify(file, null, 2),
              "application/json"
            )
          }}
        >
          <Download />
          Tải tệp JSON
        </Button>
        <Button type="submit" disabled={!trimmed}>
          Lưu trong trình duyệt
        </Button>
      </div>
    </form>
  )
}

function OpenList({ simulation, onClose }) {
  const [maps, setMaps] = useState(listSavedMaps)
  const fileRef = useRef(null)

  function open(map) {
    simulation.replaceSetup(map.setup, map.name)
    toast(`Đã mở "${map.name}"`)
    onClose()
  }

  async function importFile(file) {
    if (!file) return
    const map = parseMapFile(await file.text())
    if (map) open(map)
    else toast("Tệp này không phải bản đồ hợp lệ.")
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      {maps.length === 0 ? (
        <EmptyNote>
          Chưa lưu bản đồ nào. Sửa bản đồ rồi bấm nút Lưu bản đồ.
        </EmptyNote>
      ) : (
        <ul className="grid max-h-80 gap-1.5 overflow-y-auto">
          {maps.map((map) => (
            <li
              key={map.id}
              className="grid grid-cols-[1fr_auto] items-center gap-1 rounded-md bg-muted pr-2"
            >
              <button
                type="button"
                onClick={() => open(map)}
                className="grid grid-cols-[4rem_1fr] items-center gap-3 rounded-md p-1.5 text-left hover:bg-taxi-wash"
              >
                <LotThumbnail setup={map.setup} />
                <span className="leading-tight">
                  <span className="block font-semibold">{map.name}</span>
                  <span className="text-[13px] text-muted-foreground">
                    {map.setup.map.width} × {map.setup.map.height},{" "}
                    {map.setup.map.slots.length} ô đỗ, lưu{" "}
                    {new Date(map.savedAt).toLocaleString("vi-VN")}
                  </span>
                </span>
              </button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Xóa bản đồ ${map.name}`}
                onClick={() => {
                  deleteSavedMap(map.id)
                  setMaps(listSavedMaps())
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => importFile(event.target.files?.[0])}
      />
      <Button
        variant="outline"
        className="justify-self-end"
        onClick={() => fileRef.current?.click()}
      >
        <FileUp />
        Mở tệp JSON
      </Button>
    </div>
  )
}

export function MapLibraryDialog({ mode, simulation, onClose }) {
  return (
    <Dialog
      open={mode !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {mode === "save" ? "Lưu bản đồ" : "Mở bản đồ đã lưu"}
          </DialogTitle>
          <DialogDescription>
            {mode === "save"
              ? "Lưu cả lưới đường, ô đỗ, cổng, xe, vật cản và robot."
              : "Mọi thuật toán sẽ chạy trên bản đồ vừa mở."}
          </DialogDescription>
        </DialogHeader>
        {mode === "save" && (
          <SaveForm simulation={simulation} onClose={onClose} />
        )}
        {mode === "open" && (
          <OpenList simulation={simulation} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  )
}
