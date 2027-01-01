import type { Vec2 } from '@ff2/shared'
import { MOVE } from '../constants/edit'

/**
 * Tells when a finger stops. It is the finger that has to stand still, not the piece that has to stay in its square:
 * on a slow phone a few frames between two squares already last as long as a rest, and the slow check ran all along.
 */
export class FingerRest {
  private x: number
  private y: number
  private stillMs = 0

  constructor({ x, y }: Vec2) {
    this.x = x
    this.y = y
  }

  /** Once a frame, with where the finger is now (art px): whether it has stood still for `MOVE.restMs`. */
  hasStopped({ x, y }: Vec2, deltaMs: number): boolean {
    if (Math.hypot(x - this.x, y - this.y) > MOVE.restTravelPx) {
      this.x = x
      this.y = y
      this.stillMs = 0
      return false
    }
    this.stillMs += deltaMs
    return this.stillMs >= MOVE.restMs
  }
}
