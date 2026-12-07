/**
 * The game's "now": the device clock, plus an offset that scripted checks can move forward (window.__ff2) to see
 * crops grow and water dry without waiting. The server's clock replaces it in M3.
 */
export class GameClock {
  private offsetMs = 0

  now(): number {
    return Date.now() + this.offsetMs
  }

  /** Debug only: jumps the game clock forward. */
  advance(ms: number): void {
    this.offsetMs += Math.max(0, ms)
  }
}
