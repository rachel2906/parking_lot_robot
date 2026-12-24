import { Download, Eye, Play, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  clearRecords,
  removeRecord,
  toCsv,
  useHistory,
} from "@/history/history-store"
import { cn } from "@/lib/utils"
import { downloadText } from "@/lot/map-library"
import { EmptyNote } from "@/panels/fields"
import { formatMs, formatNumber } from "@/simulation/frame"

const HEADINGS = [
  "Kịch bản",
  "Bản đồ",
  "Robot",
  "Thuật toán",
  "Thời gian",
  "Node đã duyệt",
  "Chi phí",
  "Kết quả",
]
const NUMERIC = new Set(["Robot", "Thời gian", "Node đã duyệt", "Chi phí"])

function RecordRow({ record, onReview, onRerun }) {
  const label = `${record.scenarioName}, ${record.algorithmName}`
  return (
    <tr className="border-b align-top last:border-0">
      <td className="py-2 pr-3">
        <span className="block font-semibold">{record.scenarioName}</span>
        <span className="text-[13px] text-muted-foreground">
          {record.functionName},{" "}
          {new Date(record.ranAt).toLocaleString("vi-VN", {
            dateStyle: "short",
            timeStyle: "short",
          })}
        </span>
      </td>
      <td className="py-2 pr-3">
        {record.mapName}
        <span className="block text-[13px] text-muted-foreground">
          {record.mapSize}
        </span>
      </td>
      <td className="py-2 pr-3 text-right tabular-nums">{record.robotCount}</td>
      <td className="py-2 pr-3 font-semibold">{record.algorithmName}</td>
      <td className="py-2 pr-3 text-right whitespace-nowrap tabular-nums">
        {formatMs(record.computeMs)}
      </td>
      <td className="py-2 pr-3 text-right tabular-nums">
        {formatNumber(record.explored)}
      </td>
      <td className="py-2 pr-3 text-right tabular-nums">
        {formatNumber(record.cost)}
      </td>
      <td className="py-2 pr-3">
        <span
          className={cn(
            "font-semibold",
            record.isSuccess ? "text-go" : "text-stop"
          )}
        >
          {record.isSuccess ? "Thành công" : "Thất bại"}
        </span>
        <span className="block text-[13px] text-muted-foreground">
          {record.result}
        </span>
      </td>
      <td className="py-1.5">
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            title="Xem lại kết quả"
            aria-label={`Xem lại ${label}`}
            onClick={onReview}
          >
            <Eye />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            title="Chạy lại từ đầu"
            aria-label={`Chạy lại ${label}`}
            onClick={onRerun}
          >
            <Play />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Xóa bản ghi"
            aria-label={`Xóa ${label}`}
            onClick={() => removeRecord(record.id)}
          >
            <Trash2 />
          </Button>
        </div>
      </td>
    </tr>
  )
}

export function HistoryDialog({ isOpen, onClose, onReview, onRerun }) {
  const records = useHistory()
  return (
    <Dialog open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_auto_minmax(0,1fr)] sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Lịch sử mô phỏng</DialogTitle>
          <DialogDescription>
            Mỗi lần mô phỏng chạy tới hết được lưu trong trình duyệt này.
          </DialogDescription>
        </DialogHeader>
        {records.length > 0 && (
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={clearRecords}>
              <Trash2 />
              Xóa hết
            </Button>
            <Button
              size="sm"
              onClick={() =>
                downloadText(
                  "lich-su-mo-phong.csv",
                  toCsv(records),
                  "text/csv;charset=utf-8"
                )
              }
            >
              <Download />
              Xuất CSV
            </Button>
          </div>
        )}
        {records.length === 0 ? (
          <EmptyNote>
            Chưa có lần chạy nào. Bấm Start và để mô phỏng chạy tới hết.
          </EmptyNote>
        ) : (
          <div className="overflow-auto">
            <table className="w-full min-w-220 text-sm">
              <thead className="sticky top-0 bg-background">
                <tr className="border-b text-left text-[13px]">
                  {HEADINGS.map((heading) => (
                    <th
                      key={heading}
                      className={cn(
                        "py-1.5 pr-3 font-semibold",
                        NUMERIC.has(heading) && "text-right"
                      )}
                    >
                      {heading}
                    </th>
                  ))}
                  <th className="py-1.5">
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <RecordRow
                    key={record.id}
                    record={record}
                    onReview={() => onReview(record)}
                    onRerun={() => onRerun(record)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
