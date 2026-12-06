import type { Cell } from './SoilPainter'

/** Tells a second tap on the same cell within a window (double-tap to harvest) from two separate taps. */
export class DoubleTap {
  private lastU = Number.NaN
  private lastV = Number.NaN
  private lastAt = Number.NEGATIVE_INFINITY

  constructor(private readonly windowMs: number) {}

  /** Records a tap; returns true when it completes a double tap (the pair is then forgotten). */
  tap(cell: Cell, nowMs: number): boolean {
    const isDouble = cell.u === this.lastU && cell.v === this.lastV && nowMs - this.lastAt <= this.windowMs
    if (isDouble) {
      this.lastAt = Number.NEGATIVE_INFINITY
      return true
    }
    this.lastU = cell.u
    this.lastV = cell.v
    this.lastAt = nowMs
    return false
  }
}
