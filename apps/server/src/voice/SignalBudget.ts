import { SECOND_MS } from '@ff2/shared'

/** How many messages a seat may still send: `perSecond` at once, refilled evenly over a second. */
export class SignalBudget {
  private left: number

  constructor(
    private readonly perSecond: number,
    private since: number,
  ) {
    this.left = perSecond
  }

  /** Spends one message; false when there is none left. */
  take(now: number): boolean {
    const refill = (Math.max(0, now - this.since) / SECOND_MS) * this.perSecond
    this.left = Math.min(this.perSecond, this.left + refill)
    this.since = now
    if (this.left < 1) return false
    this.left -= 1
    return true
  }
}
