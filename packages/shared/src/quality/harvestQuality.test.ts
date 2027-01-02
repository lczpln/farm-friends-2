import { describe, expect, it } from 'vitest'
import { careOf, rollQuality, SEASON_STAR_CAP, seasonStarCap, starChance, starOdds } from './harvestQuality'

const fixed = (value: number) => () => value

describe('harvest quality', () => {
  it('gives stars a 20 % chance at the unlock level with steady water, more with Nível, capped', () => {
    expect(starChance({ care: 1, levelsAbove: 0 })).toBeCloseTo(0.2)
    expect(starChance({ care: 1, levelsAbove: 5 })).toBeCloseTo(0.3)
    expect(starChance({ care: 1, levelsAbove: 50 })).toBeCloseTo(0.4)
    expect(starChance({ care: 0.8, levelsAbove: 0 })).toBeCloseTo(0.16)
  })

  it('gives no stars to a crop left dry half its time, and the luck bonus adds to the chance', () => {
    expect(starChance({ care: 0.49, levelsAbove: 10 })).toBe(0)
    expect(starChance({ care: 1, levelsAbove: 0, luckBonus: 0.1 })).toBeCloseTo(0.3)
  })

  it('splits starred rolls into three, two and one star; three only with near-perfect care', () => {
    const steady = { care: 1, levelsAbove: 0 }
    expect(rollQuality(steady, fixed(0.01))).toBe(3)
    expect(rollQuality(steady, fixed(0.04))).toBe(2)
    expect(rollQuality(steady, fixed(0.1))).toBe(1)
    expect(rollQuality(steady, fixed(0.2))).toBe(0)
    expect(rollQuality({ care: 0.8, levelsAbove: 0 }, fixed(0.01))).toBe(2)
  })

  it('tells how often each number of stars comes, as the rolls give them', () => {
    const rolls = 2000
    for (const inputs of [
      { care: 1, levelsAbove: 0 },
      { care: 1, levelsAbove: 50 },
      { care: 0.8, levelsAbove: 5 },
      { care: 0.3, levelsAbove: 5 },
      { care: 1, levelsAbove: 5, maxStars: SEASON_STAR_CAP },
    ]) {
      const counted = starOdds(inputs).map(() => 0)
      for (let roll = 0; roll < rolls; roll++) counted[rollQuality(inputs, fixed((roll + 0.5) / rolls))]!++
      for (const [stars, odds] of starOdds(inputs).entries()) expect(odds).toBeCloseTo(counted[stars]! / rolls, 2)
    }
  })

  it('measures care as the wet share of growing time', () => {
    expect(careOf(3, 1)).toBe(0.75)
    expect(careOf(0, 0)).toBe(1)
  })
})

describe('season star cap', () => {
  it('caps a crop that grew mostly off season at two stars', () => {
    expect(seasonStarCap(0, 100)).toBeUndefined()
    expect(seasonStarCap(50, 100)).toBeUndefined()
    expect(seasonStarCap(51, 100)).toBe(SEASON_STAR_CAP)
    const steady = { care: 1, levelsAbove: 0 }
    expect(rollQuality({ ...steady, maxStars: seasonStarCap(80, 100) }, () => 0.01)).toBe(2)
    expect(rollQuality({ ...steady, maxStars: seasonStarCap(80, 100) }, () => 0.1)).toBe(1)
  })
})
