import { describe, expect, it } from 'vitest'
import { STEP_DUST_BACK_TILES } from '../constants/character'
import { backOffset } from './StepDust'

describe('step dust', () => {
  it('starts the puff behind the foot, against the walk', () => {
    const [u, v] = backOffset(0.5, 0)
    expect(u).toBeCloseTo(-STEP_DUST_BACK_TILES)
    expect(v).toBeCloseTo(0)
  })

  it('starts the first puff on the foot', () => {
    expect(backOffset(Number.NaN, Number.NaN)).toEqual([0, 0])
  })
})
