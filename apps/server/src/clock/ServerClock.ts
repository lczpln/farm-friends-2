/**
 * The game server's clock: the real time plus an offset. The offset is zero unless a dev-login server is asked to move
 * it (`devClockRoute`, Lucas 2026-12-15); production never registers that route, so there it always reads the real time.
 */
export class ServerClock {
  private offsetMs = 0

  /** The game time now (epoch ms). An arrow property so it can be passed on as `now: clock.now`. */
  readonly now = (): number => Date.now() + this.offsetMs

  get offset(): number {
    return this.offsetMs
  }

  /** Sets how far the game clock runs from the real one (negative: behind). */
  setOffset(offsetMs: number): void {
    this.offsetMs = offsetMs
  }
}
