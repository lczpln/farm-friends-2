import type { Facing, Vec2 } from '@ff2/shared'
import { FIGURE_TRACK, REMOTE_DELAY_MS } from '../constants/net'

/** Where somebody is on the ground (tiles), and whether they are on their way. */
export interface Stance extends Vec2 {
  facing: Facing
  moving: boolean
}
interface Sample extends Vec2 {
  at: number
  facing: Facing
}

/**
 * Where the room said somebody was, played back a little late so there are always two places to move between. Their work
 * is told as it lands, so while they are at it they are shown further behind (`fallBehind`): they stand there for the
 * whole swing, and walk on to the next plot only once it is done.
 */
export class FigureTrack {
  private readonly samples: Sample[]
  private lagMs = REMOTE_DELAY_MS
  private wantedLagMs = REMOTE_DELAY_MS
  private behindUntil = -Infinity
  private playedAt: number

  constructor(at: number, { x, y }: Vec2, facing: Facing) {
    this.samples = [{ at, x, y, facing }]
    this.playedAt = at
  }

  /** The room's latest word. */
  take(at: number, { x, y }: Vec2, facing: Facing): void {
    const last = this.samples.at(-1)!
    if (last.x === x && last.y === y && last.facing === facing) return
    // They stood there until just now, rather than creeping over since the last word.
    const stoodUntil = at - FIGURE_TRACK.stepMs
    if (last.at < stoodUntil) this.samples.push({ ...last, at: stoodUntil })
    this.samples.push({ at, x, y, facing })
  }

  /** They got here some other way (a leap off a horse): the track goes on from this place. */
  startFrom(at: number, { x, y }: Vec2, facing: Facing): void {
    this.samples.length = 0
    this.samples.push({ at, x, y, facing })
  }

  /** Shown `lagMs` late for the next `forMs`: they wait where they are while the clock falls behind. */
  fallBehind(lagMs: number, forMs: number): void {
    this.wantedLagMs = Math.max(lagMs, REMOTE_DELAY_MS)
    this.behindUntil = this.playedAt + forMs
  }

  /** Whether they are shown later than usual: only then does the track itself know that they walk. */
  get isBehind(): boolean {
    return this.lagMs > REMOTE_DELAY_MS
  }

  play(now: number): Stance {
    const passedMs = now - this.playedAt
    this.playedAt = now
    const lagMs = now < this.behindUntil ? this.wantedLagMs : REMOTE_DELAY_MS
    this.lagMs =
      this.lagMs < lagMs
        ? Math.min(lagMs, this.lagMs + passedMs)
        : Math.max(lagMs, this.lagMs - passedMs * FIGURE_TRACK.catchUpShare)
    const at = now - this.lagMs
    const { samples } = this
    while (samples.length > 1 && samples[1]!.at <= at) samples.shift()
    const [from, to] = samples as [Sample, Sample?]
    if (!to || at <= from.at) return { x: from.x, y: from.y, facing: from.facing, moving: false }
    const share = (at - from.at) / (to.at - from.at)
    return {
      x: from.x + (to.x - from.x) * share,
      y: from.y + (to.y - from.y) * share,
      facing: to.facing,
      moving: from.x !== to.x || from.y !== to.y,
    }
  }
}
