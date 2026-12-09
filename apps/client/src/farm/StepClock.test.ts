import { describe, expect, it } from 'vitest'
import { STEP_INTERVAL_MS } from '../constants/character'
import { StepClock } from './StepClock'

const FRAME_MS = 16

describe('StepClock', () => {
  it('lands the first step at once, then one every interval while moving', () => {
    const clock = new StepClock()
    let steps = 0
    for (let t = 0; t < STEP_INTERVAL_MS * 3; t += FRAME_MS) if (clock.tick(FRAME_MS, true)) steps++
    expect(steps).toBe(3)
  })

  it('takes no step while standing, and starts over when walking again', () => {
    const clock = new StepClock()
    expect(clock.tick(FRAME_MS, true)).toBe(true)
    expect(clock.tick(FRAME_MS, false)).toBe(false)
    expect(clock.tick(FRAME_MS, true)).toBe(true)
  })
})
