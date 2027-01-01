import { describe, expect, it } from 'vitest'
import { MOVE } from '../constants/edit'
import { FingerRest } from './FingerRest'

/** A frame of a slow phone: two of them last as long as a rest. */
const SLOW_FRAME_MS = MOVE.restMs / 2

describe('FingerRest', () => {
  it('never counts a finger on the move as stopped, however long the frames', () => {
    const rest = new FingerRest({ x: 0, y: 0 })
    const stops = [1, 2, 3, 4, 5].map((n) => rest.hasStopped({ x: n * (MOVE.restTravelPx + 1), y: 0 }, SLOW_FRAME_MS))
    expect(stops).not.toContain(true)
  })

  it('counts a finger that only trembles as stopped', () => {
    const rest = new FingerRest({ x: 0, y: 0 })
    expect(rest.hasStopped({ x: MOVE.restTravelPx, y: 0 }, SLOW_FRAME_MS)).toBe(false)
    expect(rest.hasStopped({ x: 0, y: 0 }, SLOW_FRAME_MS)).toBe(true)
  })
})
