import { useSyncExternalStore } from "react"

import { readStored, writeStored } from "@/lib/storage"

const STORAGE_KEY = "robot-bai-do-xe:history"
const MAX_RECORDS = 80

let records = readStored(STORAGE_KEY, [])
const listeners = new Set()

function update(next) {
  records = next
  listeners.forEach((listener) => listener())
  for (let keep = next.length; keep > 0; keep = Math.floor(keep / 2)) {
    if (writeStored(STORAGE_KEY, next.slice(0, keep))) return
  }
  writeStored(STORAGE_KEY, [])
}

export function addRecord(record) {
  const now = new Date()
  const entry = {
    ...record,
    id: `run-${now.getTime()}-${records.length}`,
    ranAt: now.toISOString(),
  }
  update([entry, ...records].slice(0, MAX_RECORDS))
}

export function removeRecord(id) {
  update(records.filter((record) => record.id !== id))
}

export function clearRecords() {
  update([])
}

function subscribe(listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useHistory() {
  return useSyncExternalStore(subscribe, () => records)
}

const COLUMNS = [
  ["Thời điểm", ({ ranAt }) => new Date(ranAt).toLocaleString("vi-VN")],
  ["Chức năng", ({ functionName }) => functionName],
  ["Kịch bản", ({ scenarioName }) => scenarioName],
  ["Bản đồ", ({ mapName }) => mapName],
  ["Kích thước", ({ mapSize }) => mapSize],
  ["Số robot", ({ robotCount }) => robotCount],
  ["Thuật toán", ({ algorithmName }) => algorithmName],
  ["Thời gian chạy (ms)", ({ computeMs }) => computeMs?.toFixed(3) ?? null],
  ["Node đã duyệt", ({ explored }) => explored],
  ["Node đã mở rộng", ({ expanded }) => expanded],
  ["Độ dài đường", ({ length }) => length],
  ["Tổng chi phí", ({ cost }) => cost],
  ["Kết quả", ({ isSuccess }) => (isSuccess ? "Thành công" : "Thất bại")],
  ["Chi tiết", ({ result }) => result],
]

function escapeCell(value) {
  const text = value === null ? "" : String(value)
  const isFormula = /^[=+@-]/.test(text) && Number.isNaN(Number(text))
  const safe = isFormula ? `'${text}` : text
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function toCsv(items) {
  const lines = [
    COLUMNS.map(([title]) => escapeCell(title)),
    ...items.map((item) => COLUMNS.map(([, read]) => escapeCell(read(item)))),
  ]
  return `\uFEFF${lines.map((line) => line.join(",")).join("\r\n")}\r\n`
}
