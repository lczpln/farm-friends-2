import { describe, expect, it } from 'vitest'
import { BIOME_SIGN } from '../constants/trail'
import { biomeSignPose } from './biomeSignMotion'

describe('biome sign motion (#337)', () => {
  it('drops from above, overshoots, swings out and is still by 60 %, then rises off the screen', () => {
    expect(biomeSignPose(0, false).height).toBe(-1)
    expect(biomeSignPose(0.14, false).height).toBeGreaterThan(0)
    expect(biomeSignPose(0.2, false).angleDeg).toBe(-5)
    expect(biomeSignPose(0.28, false).angleDeg).toBe(3.5)
    for (const share of [0.6, 0.7, 0.86])
      expect(biomeSignPose(share, false)).toEqual({ height: 0, angleDeg: 0, alpha: 1 })
    expect(biomeSignPose(1, false).height).toBe(-1)
  })

  it('only fades in, holds and fades out with reduced motion', () => {
    expect(biomeSignPose(0, true)).toEqual({ height: 0, angleDeg: 0, alpha: 0 })
    expect(biomeSignPose(BIOME_SIGN.fadeIn / 2, true).alpha).toBeCloseTo(0.5)
    expect(biomeSignPose(0.5, true)).toEqual({ height: 0, angleDeg: 0, alpha: 1 })
    expect(biomeSignPose(1, true).alpha).toBe(0)
  })
})
