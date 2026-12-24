import { readStored, writeStored } from "@/lib/storage"
import { isValidMap } from "@/lot/map-editing"

const STORAGE_KEY = "robot-bai-do-xe:maps"
const MAX_MAPS = 30

export function listSavedMaps() {
  return readStored(STORAGE_KEY, [])
}

export function saveMap(name, setup) {
  const now = new Date()
  const entry = {
    id: `map-${now.getTime()}`,
    name,
    savedAt: now.toISOString(),
    setup,
  }
  const others = listSavedMaps().filter((item) => item.name !== name)
  return writeStored(STORAGE_KEY, [entry, ...others].slice(0, MAX_MAPS))
}

export function deleteSavedMap(id) {
  return writeStored(
    STORAGE_KEY,
    listSavedMaps().filter((item) => item.id !== id)
  )
}

const LIST_KEYS = [
  "occupied",
  "reserved",
  "obstacles",
  "closedGates",
  "vehicles",
  "incidents",
  "robots",
  "tasks",
]

export function parseMapFile(text) {
  try {
    const parsed = JSON.parse(text)
    const setup = parsed.setup
    if (!setup || typeof parsed.name !== "string") return null
    if (LIST_KEYS.some((key) => !Array.isArray(setup[key]))) return null
    if (!setup.start || !setup.goal || !isValidMap(setup.map)) return null
    return {
      id: parsed.id ?? `map-${Date.now()}`,
      name: parsed.name,
      savedAt: parsed.savedAt ?? new Date().toISOString(),
      setup,
    }
  } catch {
    return null
  }
}

export function downloadText(fileName, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
