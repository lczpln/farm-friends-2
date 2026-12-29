import { describe, expect, it } from 'vitest'
import { HORSE_LEAP } from '../constants/horses'
import { leapAt } from './leap'

describe('getting on a horse', () => {
  it('starts on the ground and ends in the saddle, never past either', () => {
    expect(leapAt(0)).toEqual({ way: 0, lift: 0 })
    expect(leapAt(1).way).toBe(1)
    expect(leapAt(1).lift).toBeCloseTo(0)
  })

  it('goes up over the straight line and only forward', () => {
    const moments = Array.from({ length: 21 }, (_, i) => leapAt(i / 20))
    for (const [i, { way }] of moments.entries()) if (i > 0) expect(way).toBeGreaterThanOrEqual(moments[i - 1]!.way)
    expect(Math.max(...moments.map(({ lift }) => lift))).toBeGreaterThan(HORSE_LEAP.arc * 0.9)
  })
})
