/**
 * The game's "now". Offline it is the device clock; online it follows the server's clock (the server decides every
 * time a rule reads), estimated from clock sync replies. Scripted checks can also move it forward (window.__ff2) to
 * see crops grow and water dry without waiting.
 */
export class GameClock {
  private offsetMs = 0
  private debugMs = 0

  now(): number {
    return Date.now() + this.offsetMs + this.debugMs
  }

  /** Follows the server clock: `offsetMs` is server time minus device time. */
  syncTo(offsetMs: number): void {
    this.offsetMs = offsetMs
  }

  /** Debug only: jumps the game clock forward. */
  advance(ms: number): void {
    this.debugMs += Math.max(0, ms)
  }
}
