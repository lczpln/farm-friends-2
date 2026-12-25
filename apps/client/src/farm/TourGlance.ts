import type { Vec2 } from '@ff2/shared'
import { TOUR_GLANCE } from '../constants/tour'

export interface TourGlanceParts {
  /** The view glides to a world point (px), and back to the farmer. */
  lookAt: (x: number, y: number, ms: number) => void
  recentre: () => void
  /** Whether the view goes where it was sent; false once the player dragged it away. */
  viewFollows: () => boolean
  /** The farmer walks or works: the view belongs on them. */
  farmerBusy: () => boolean
}

/**
 * The view's quick trip to what a step of the tour points at, when it may stand far off the screen (Lucas 2026-12-24:
 * the shipping box): it waits for a calm moment, glides there, stays long enough to see the hand and glides back to
 * the farmer. The player always wins: a drag keeps the view where they put it, a walk brings it back at once, and
 * bubbles or a sheet opened on the way hold it still until they close.
 */
export class TourGlance {
  private target: Vec2 | undefined
  private state: 'none' | 'waiting' | 'away' = 'none'
  private elapsedMs = 0

  constructor(private readonly parts: TourGlanceParts) {}

  /** The view is away from the farmer, sent by the tour: nobody is lost, so the farmer's pin stays away. */
  get guidesView(): boolean {
    return this.state === 'away'
  }

  /** Goes to this world point (px) at the next calm moment. */
  start(target: Readonly<Vec2>): void {
    this.target = { x: target.x, y: target.y }
    this.state = 'waiting'
    this.elapsedMs = 0
  }

  /** The step is over: a trip not begun never happens, one under way comes back. */
  stop(): void {
    if (this.state === 'away' && this.parts.viewFollows()) this.parts.recentre()
    this.state = 'none'
  }

  /** Every frame; `quiet`: something else holds the screen. */
  update(deltaMs: number, quiet: boolean): void {
    if (this.state === 'none') return
    const { lookAt, viewFollows, farmerBusy } = this.parts
    if (this.state === 'waiting') {
      // A calm moment lasts: the farmer between two plots of a harvest is still at work.
      this.elapsedMs = quiet || farmerBusy() || !viewFollows() ? 0 : this.elapsedMs + deltaMs
      if (this.elapsedMs < TOUR_GLANCE.calmMs) return
      this.state = 'away'
      this.elapsedMs = 0
      lookAt(this.target!.x, this.target!.y, TOUR_GLANCE.goMs)
      return
    }
    if (!viewFollows()) {
      this.state = 'none'
      return
    }
    if (farmerBusy()) {
      this.stop()
      return
    }
    if (quiet) return
    this.elapsedMs += deltaMs
    if (this.elapsedMs >= TOUR_GLANCE.goMs + TOUR_GLANCE.stayMs) this.stop()
  }
}
