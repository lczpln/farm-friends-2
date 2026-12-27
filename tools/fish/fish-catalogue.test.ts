import { describe, expect, it } from 'vitest'
import {
  CAST_ENERGY,
  FISH,
  PIRACEMA_FISH,
  baitOf,
  catchXp,
  fishItemId,
  fishOf,
  itemInfo,
  newestSeedReisPerEnergy,
  newestSeedXpPerEnergy,
  priceAtQuality,
  rodOf,
  sideWorkXp,
} from '@ff2/shared'
import { check, farmAt, landRate, pool, qualityOdds, reisPerEnergy, xpShareOfGarden } from './fish-catalogue'

describe('fishing balance', () => {
  it('charges a bait only when a target can bite in that pool', () => {
    const lure = baitOf('isca-tucunare')
    expect(reisPerEnergy('rio', 'bambu', false, lure)).toBe(reisPerEnergy('rio', 'bambu'))
    expect(reisPerEnergy('estrada', 'prata', false, lure)).toBeGreaterThan(reisPerEnergy('estrada', 'prata'))
  })
  it('keeps fishing a side income that grows with each rod (fish-catalogue --check)', () => expect(check()).toEqual([]))
})

// Cross-check the reference tables against actual shipping prices and XP awards at the beta unlocks.
describe('unbaited fishing at the beta rod unlocks (#406)', () => {
  it.each([
    ['bronze', 12, 'rio', true, false, 19, 14],
    ['prata', 24, 'rio', false, false, 105, 83],
    ['prata', 24, 'rio', false, true, 106, 37],
    ['prata', 24, 'estrada', false, false, 84, 73],
    ['prata', 24, 'estrada', false, true, 85, 62],
  ] as const)('%s at level %i in %s', (rod, level, spot, night, rain, normal, piracema) => {
    expect(rodOf(rod).nivel).toBe(level)
    expect(farmAt(level)).toBe(Math.round(newestSeedReisPerEnergy(level)))
    let income = 0
    let retained = 0
    let xp = sideWorkXp(level, CAST_ENERGY)
    for (const [fish, share] of pool(spot, rod, night, undefined, { fish: FISH, rain })) {
      const landed = share * landRate(fish, rod)
      const price = itemInfo(fishItemId(fish))!.sellPrice
      expect(price).toBe(fish.price)
      const sale = qualityOdds(level, fish).reduce((sum, chance, tier) => sum + chance * priceAtQuality(price, tier), 0)
      const value = (landed * sale) / CAST_ENERGY
      income += value
      if (!PIRACEMA_FISH.has(fish.id)) retained += value
      xp += landed * catchXp(level, fish.difficulty, false)
    }
    // Released fish still bite and award XP. Allow one unit for the rounded reference values.
    expect(Math.abs(income - normal)).toBeLessThan(1)
    expect(Math.abs(retained - piracema)).toBeLessThan(1)
    expect(Math.abs(income - reisPerEnergy(spot, rod, night, undefined, { fish: FISH, rain }))).toBeLessThan(
      1 / CAST_ENERGY,
    )
    const gardenXp = newestSeedXpPerEnergy(level)
    expect(xp / CAST_ENERGY / gardenXp).toBeCloseTo(xpShareOfGarden(spot, rod, night, rain))
    expect(gardenXp / (xp / CAST_ENERGY)).toBeGreaterThanOrEqual(2.35)
  })
})

it('preserves approved prices, including the two cheaper difficulty-four species', () => {
  for (const [id, price] of Object.entries({
    canivete: 7,
    curimba: 14,
    sarapo: 16,
    matrinxa: 1900,
    jau: 4600,
    pacu: 1800,
    tucunare: 4300,
    pintado: 2000,
    truta: 500,
    piracanjuba: 560,
  })) {
    expect(fishOf(id)?.price).toBe(price)
  }
})
