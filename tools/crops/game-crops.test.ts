import { WATERING_LASTS_FACTOR, WATER_NEED } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { GAME_CROPS } from './game-crops'
import { WATER_FACTOR, build } from './ladder'

// ladder.ts designs the ladder and the game copies it: the sims play the game's copy, so the two must agree.
describe('the game plays the designed crop ladder', () => {
  it('has the same crops, prices, times and XP as ladder.ts', () => expect(GAME_CROPS).toEqual(build()))
  it('dries plots with the same water factors', () =>
    expect([WATER_FACTOR.L, WATER_FACTOR.M, WATER_FACTOR.H]).toEqual([
      WATERING_LASTS_FACTOR[WATER_NEED.low],
      WATERING_LASTS_FACTOR[WATER_NEED.medium],
      WATERING_LASTS_FACTOR[WATER_NEED.high],
    ]))
})
