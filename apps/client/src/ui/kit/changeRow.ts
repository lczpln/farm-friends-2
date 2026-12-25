/** Trades one after another on the same open sheet add up in one amount (Lucas 2026-12-25). */
export class ChangeRow {
  private last?: { row: object; at: number; sum: number }

  constructor(private readonly withinMs: number) {}

  /** The amount to show for `delta` now. Without a `row`, or after a pause, on another row or the other way, it starts over. */
  add(delta: number, now: number, row?: object): number {
    const { last } = this
    const goesOn =
      row && last && last.row === row && now - last.at <= this.withinMs && Math.sign(last.sum) === Math.sign(delta)
    const sum = goesOn ? last.sum + delta : delta
    this.last = row && { row, at: now, sum }
    return sum
  }
}
