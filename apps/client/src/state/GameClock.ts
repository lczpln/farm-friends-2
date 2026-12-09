/**
 * The game's "now": the server's clock (the server decides every time a rule reads), estimated from clock sync
 * replies. Dev cheats move the server's farm clock, never this one directly.
 */
export class GameClock {
  private offsetMs = 0

  now(): number {
    return Date.now() + this.offsetMs
  }

  /** Follows the server clock: `offsetMs` is server time minus device time. */
  syncTo(offsetMs: number): void {
    this.offsetMs = offsetMs
  }
}
