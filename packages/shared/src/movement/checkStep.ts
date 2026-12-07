import type { CollisionGrid } from '../collision/CollisionGrid'
import { FOOTPRINT_HALF_SIZE_TILES, WALK_SPEED_TILES_PER_SECOND } from '../constants/movement'
import { POSITION_SLACK_TILES } from '../constants/reach'
import type { Vec2 } from '../iso/vector'

/** Walking may run this much faster than the speed before the server calls it cheating (frame timing, jitter). */
export const STEP_SPEED_TOLERANCE = 1.25
/** The most walking time a burst of late updates may carry (a network hiccup), in ms. */
export const STEP_BURST_MS = 1_000

const MS_PER_SECOND = 1_000

/**
 * The server's check of a player's reported positions. The client moves at once and sends where it is; the server
 * lets each step through while it fits a walking budget (refilled at walking speed with some tolerance, capped so
 * idle time cannot be saved up for a dash) and the footprint is not inside something solid. A refused step puts the
 * player back where the server last accepted them.
 */
export class StepBudget {
  private tiles: number

  constructor(private lastAt: number) {
    this.tiles = StepBudget.cap()
  }

  private static cap(): number {
    return (WALK_SPEED_TILES_PER_SECOND * STEP_SPEED_TOLERANCE * STEP_BURST_MS) / MS_PER_SECOND + POSITION_SLACK_TILES
  }

  /** Whether a step from `from` to `to`, reported at `now`, is allowed; spends the budget when it is. */
  allow(grid: CollisionGrid, from: Vec2, to: Vec2, now: number): boolean {
    const elapsed = Math.max(0, now - this.lastAt)
    this.lastAt = Math.max(this.lastAt, now)
    const refill = (WALK_SPEED_TILES_PER_SECOND * STEP_SPEED_TOLERANCE * elapsed) / MS_PER_SECOND
    this.tiles = Math.min(StepBudget.cap(), this.tiles + refill)
    if (!Number.isFinite(to.x) || !Number.isFinite(to.y)) return false
    const distance = Math.hypot(to.x - from.x, to.y - from.y)
    if (distance > this.tiles) return false
    if (grid.isSquareBlocked(to.x, to.y, FOOTPRINT_HALF_SIZE_TILES)) return false
    this.tiles -= distance
    return true
  }
}
