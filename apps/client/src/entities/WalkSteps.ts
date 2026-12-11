import { WALK_STEP_FRAMES } from '../constants/character'

/**
 * Tells when a walking foot lands: the walk cycle's frame on show is read every game frame, and a step lands when the
 * cycle reaches (or runs past, on a slow device) one of its step frames. The footstep's sound and dust go off there,
 * in time with the feet at any pace.
 */
export class WalkSteps {
  private lastFrame: number | undefined

  constructor(private readonly cycleFrames: number) {}

  /** `frame` is the walk cycle's frame on show (from 0), or undefined when not walking; true when a foot lands. */
  update(frame: number | undefined): boolean {
    const last = this.lastFrame
    this.lastFrame = frame
    if (frame === undefined || frame === last) return false
    if (last === undefined) return WALK_STEP_FRAMES.includes(frame)
    // Every frame passed since the last look, wrapping round the end of the cycle.
    for (let passed = (last + 1) % this.cycleFrames; ; passed = (passed + 1) % this.cycleFrames) {
      if (WALK_STEP_FRAMES.includes(passed)) return true
      if (passed === frame) return false
    }
  }
}
