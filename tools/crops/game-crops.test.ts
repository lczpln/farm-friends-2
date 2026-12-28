import { STRETCH_BY_WATER_NEED, WATER_NEED } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { LADDER_CROPS } from './game-crops'
import { STRETCH_FACTOR, build } from './ladder'

// ladder.ts designs the ladder and the game copies it: the sims play the game's copy, so the two must agree.
describe('the game plays the designed crop ladder', () => {
  it('has the same crops, prices, times and XP as ladder.ts', () => expect(LADDER_CROPS).toEqual(build()))
  it('stretches watering with the same water factors', () =>
    expect([STRETCH_FACTOR.L, STRETCH_FACTOR.M, STRETCH_FACTOR.H]).toEqual([
      STRETCH_BY_WATER_NEED[WATER_NEED.low],
      STRETCH_BY_WATER_NEED[WATER_NEED.medium],
      STRETCH_BY_WATER_NEED[WATER_NEED.high],
    ]))
})
