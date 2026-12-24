export class PriorityQueue {
  items = []

  get size() {
    return this.items.length
  }

  push(value, ...priority) {
    this.items.push({ value, priority })
    let index = this.items.length - 1
    while (index > 0) {
      const parent = (index - 1) >> 1
      if (!this.isBefore(index, parent)) break
      this.swap(index, parent)
      index = parent
    }
  }

  peek() {
    return this.items[0]
  }

  pop() {
    const top = this.items[0]
    const last = this.items.pop()
    if (!top || !last) return undefined
    if (this.items.length > 0) {
      this.items[0] = last
      this.sink(0)
    }
    return top.value
  }

  sink(start) {
    let index = start
    for (;;) {
      const left = index * 2 + 1
      const right = left + 1
      let best = index
      if (left < this.items.length && this.isBefore(left, best)) best = left
      if (right < this.items.length && this.isBefore(right, best)) best = right
      if (best === index) return
      this.swap(index, best)
      index = best
    }
  }

  isBefore(a, b) {
    return comparePriority(this.items[a].priority, this.items[b].priority) < 0
  }

  swap(a, b) {
    ;[this.items[a], this.items[b]] = [this.items[b], this.items[a]]
  }
}

export function comparePriority(a, b) {
  for (let index = 0; index < a.length; index++) {
    if (a[index] !== b[index]) return a[index] - b[index]
  }
  return 0
}
