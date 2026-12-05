/** A binary min-heap of integer ids ordered by a score array the caller owns. */
export class MinHeap {
  private readonly items: number[] = []

  constructor(private readonly scoreOf: (id: number) => number) {}

  get size(): number {
    return this.items.length
  }

  push(id: number): void {
    const items = this.items
    items.push(id)
    let child = items.length - 1
    while (child > 0) {
      const parent = (child - 1) >> 1
      if (this.scoreOf(items[parent]!) <= this.scoreOf(id)) break
      items[child] = items[parent]!
      child = parent
    }
    items[child] = id
  }

  pop(): number | undefined {
    const items = this.items
    const top = items[0]
    const last = items.pop()
    if (items.length === 0 || last === undefined) return top
    let parent = 0
    for (;;) {
      const left = parent * 2 + 1
      if (left >= items.length) break
      const right = left + 1
      const smaller = right < items.length && this.scoreOf(items[right]!) < this.scoreOf(items[left]!) ? right : left
      if (this.scoreOf(items[smaller]!) >= this.scoreOf(last)) break
      items[parent] = items[smaller]!
      parent = smaller
    }
    items[parent] = last
    return top
  }
}
