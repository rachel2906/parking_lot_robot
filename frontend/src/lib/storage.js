const fallback = new Map()

export function readStored(key, initial) {
  try {
    const raw = window.localStorage.getItem(key) ?? fallback.get(key)
    return raw ? JSON.parse(raw) : initial
  } catch {
    const raw = fallback.get(key)
    return raw ? JSON.parse(raw) : initial
  }
}

export function writeStored(key, value) {
  const raw = JSON.stringify(value)
  fallback.set(key, raw)
  try {
    window.localStorage.setItem(key, raw)
    return true
  } catch {
    return false
  }
}
