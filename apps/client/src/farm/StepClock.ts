import { STEP_INTERVAL_MS } from '../constants/character'

/** Paces footsteps while the farmer walks: the first step lands at once, then one every STEP_INTERVAL_MS. */
export class StepClock {
  private leftMs = 0

  /** Advances by one frame; true when a step lands on this frame. */
  tick(deltaMs: number, moving: boolean): boolean {
    if (!moving) {
      this.leftMs = 0
      return false
    }
    this.leftMs -= deltaMs
    if (this.leftMs > 0) return false
    this.leftMs = STEP_INTERVAL_MS
    return true
  }
}
