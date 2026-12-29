import { describe, expect, it } from 'vitest'
import {
  AVAILABLE_BAITS,
  BAITS,
  BREJO_GATHER_ENERGY,
  BREJO_LARVAE_QTY,
  BREJO_SPOT,
  CAST_ENERGY,
  FISH,
  PIRACEMA_FISH,
  NO_BAIT,
  RODS,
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
  spotOf,
  type SpotId,
} from '@ff2/shared'
import {
  castEstimate,
  check,
  farmAt,
  FARM_SHARE,
  GARDEN_XP_LEAD,
  WINDOWS,
  landRate,
  pool,
  qualityOdds,
  reisPerEnergy,
  xpShareOfGarden,
} from './fish-catalogue'

describe('fishing balance', () => {
  it('charges a bait only when a target can bite in that pool', () => {
    const lure = baitOf('isca-tucunare')
    expect(reisPerEnergy('rio', 'bambu', false, lure)).toBe(reisPerEnergy('rio', 'bambu'))
    expect(reisPerEnergy('estrada', 'prata', false, lure)).toBeGreaterThan(reisPerEnergy('estrada', 'prata'))
  })
  it('keeps fishing a side income that grows with each rod (fish-catalogue --check)', () => expect(check()).toEqual([]))
})

describe('Rio da Estrada and Brejo do Sapo balance (#877)', () => {
  it('rewards the visit on each rod, both against the two rivers and against the same pool without the locals', () => {
    const returning = FISH.filter((fish) => fish.spots.estrada)
    for (const level of [spotOf(BREJO_SPOT).level, 22, 24, 30]) {
      for (const { id, nivel } of RODS) {
        if (nivel > level) continue
        const mean = (spot: SpotId, fish = FISH) =>
          WINDOWS.reduce(
            (sum, { night, rain }) => sum + reisPerEnergy(spot, id, night, NO_BAIT, { fish, rain, level }),
            0,
          ) / WINDOWS.length
        const marsh = mean(BREJO_SPOT)
        expect(mean('estrada')).toBeGreaterThan(mean('rio'))
        expect(marsh).toBeGreaterThan(mean('estrada'))
        expect(marsh).toBeGreaterThan(mean(BREJO_SPOT, returning))
      }
    }
  })

  it('keeps live bait worthwhile on copper in the three windows outside the dry daytime peak', () => {
    for (const { night, rain } of WINDOWS) {
      const ctx = { fish: FISH, rain, level: 22 }
      const bare = reisPerEnergy('estrada', 'bronze', night, NO_BAIT, ctx)
      const baited = reisPerEnergy('estrada', 'bronze', night, baitOf('isca-viva'), ctx)
      expect(baited > bare).toBe(night || rain)
      if (!night) expect(bare).toBeGreaterThan(reisPerEnergy('rio', 'bronze', night, NO_BAIT, ctx))
    }
  })

  it.each(['estrada', BREJO_SPOT] as const)(
    'keeps common fish, side-work XP and a secondary income across rods, windows and baits at %s',
    (spot) => {
      for (const level of [spotOf(BREJO_SPOT).level, 22, 24, 30]) {
        for (const { id, nivel } of RODS) {
          if (nivel > level) continue
          for (const bait of [NO_BAIT, ...BAITS]) {
            for (const { night, rain } of WINDOWS) {
              const ctx = { fish: FISH, rain, level }
              const catches = pool(spot, id, night, bait, ctx)
              const common = catches.reduce((total, [f, w]) => total + (f.rarity === 'comum' ? w : 0), 0)
              expect(common).toBeGreaterThan(0.4)
              const value = castEstimate(spot, id, night, bait, ctx)
              expect(value.reis).toBeLessThan(newestSeedReisPerEnergy(level) * FARM_SHARE[1])
              expect(value.xpShare * GARDEN_XP_LEAD).toBeLessThan(1)
            }
          }
        }
      }
    },
  )

  it.each([
    ['bambu', 18, 'sem-isca'],
    ['bronze', 18, 'larvas'],
    ['bronze', 22, 'larvas'],
    ['prata', 24, 'isca-boa'],
  ] as const)('compares the peak of each live bait, including no bait, on %s at level %i', (rod, level, winner) => {
    const rates = [NO_BAIT, ...AVAILABLE_BAITS].map((bait) => ({
      id: bait.id,
      peak: Math.max(
        ...WINDOWS.map(({ night, rain }) => reisPerEnergy(BREJO_SPOT, rod, night, bait, { fish: FISH, rain, level })),
      ),
    }))
    expect(rates.reduce((a, b) => (a.peak >= b.peak ? a : b)).id).toBe(winner)
  })

  it('charges only the actual gathering energy of spent larvae and caps rainy-night returns', () => {
    const bait = baitOf('larvas')
    const ctx = { fish: FISH, rain: true, level: 24 }
    const silver = castEstimate(BREJO_SPOT, 'prata', true, bait, ctx)
    expect(silver.gathering).toBeCloseTo((silver.landed * BREJO_GATHER_ENERGY) / BREJO_LARVAE_QTY)
    const dryWithLure = reisPerEnergy(BREJO_SPOT, 'prata', true, baitOf('isca-boa'), { ...ctx, rain: false })
    expect(silver.reis).toBeGreaterThan(reisPerEnergy(BREJO_SPOT, 'prata', true, NO_BAIT, ctx))
    expect(silver.reis).toBeLessThan(dryWithLure)
    expect(silver.reis).toBeCloseTo(140.64, 2)
    expect(castEstimate('estrada', 'prata', true, bait, ctx).gathering).toBe(0)
    expect(castEstimate(BREJO_SPOT, 'prata', true, bait, ctx, () => ({ landed: 0, sale: 0 })).gathering).toBe(0)
  })
})

// Cross-check the reference tables against actual shipping prices and XP awards at the beta unlocks.
describe('unbaited fishing at the beta rod unlocks (#406)', () => {
  it.each([
    ['bronze', 12, 'rio', true, false, 19, 14],
    ['prata', 24, 'rio', false, false, 105, 83],
    ['prata', 24, 'rio', false, true, 106, 37],
    ['prata', 24, 'estrada', false, false, 118, 109],
    ['prata', 24, 'estrada', true, false, 118, 100],
    ['prata', 24, 'estrada', false, true, 99, 61],
    ['prata', 24, 'estrada', true, true, 97, 23],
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
    piranha: 145,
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
