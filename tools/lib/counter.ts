/** A tally of keys in first-seen order (Python's collections.Counter, for the parts the tools use). */
export class Counter<K> {
  readonly counts = new Map<K, number>()

  add(key: K, amount = 1): void {
    this.counts.set(key, (this.counts.get(key) ?? 0) + amount)
  }

  get(key: K): number {
    return this.counts.get(key) ?? 0
  }

  has(key: K): boolean {
    return this.counts.has(key)
  }

  total(): number {
    let sum = 0
    for (const n of this.counts.values()) sum += n
    return sum
  }

  /** The `n` biggest counts, ties in first-seen order. */
  mostCommon(n: number): [K, number][] {
    return [...this.counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
  }
}
