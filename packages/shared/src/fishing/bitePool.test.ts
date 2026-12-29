import { describe, expect, it } from 'vitest'
import {
  BAITS,
  BREJO_SPOT,
  baitOf,
  FISH,
  SIZE_BANDS,
  RODS,
  SPOTS,
  type SpotId,
  ROD_GROUP_WEIGHT,
  NO_BAIT,
  PIRACEMA_FISH,
  EXOTIC_FISH,
} from './catalogue'
import { bitePool, HOME_SPOT_BY_BIOME, pickFish, sizeCm, biteWeight, sizeShare } from './bitePool'

describe('bite pool', () => {
  it.each([
    [false, false, 'lambari tilapia traira pacu matrinxa', 'piranha tucunare'],
    [true, false, 'mandi cara traira pacu matrinxa', 'sarapo cascudo'],
    [false, true, 'canivete curimba dourado pintado jau', 'piabanha truta'],
    [true, true, 'bagre piau dourado pintado jau', 'jeju piracanjuba'],
  ] as const)('filters before every rod and bait, night=%s rain=%s', (night, rain, home, extra) => {
    for (const bait of [NO_BAIT, ...BAITS])
      for (const rod of RODS)
        for (const spot of ['rio', 'estrada'] as const) {
          const pool = bitePool(spot, rod.id, night, bait, rain)
          expect(pool.reduce((sum, [, share]) => sum + share, 0)).toBeCloseTo(1)
          expect(pool.map(([f]) => f.id).sort()).toEqual((spot === 'rio' ? home : home + ' ' + extra).split(' ').sort())
        }
  })
  it.each([
    [false, false, 'tuvira'],
    [true, false, 'mucum'],
    [false, true, 'jacunda'],
    [true, true, 'piramboia'],
  ] as const)('doubles only the eligible Brejo bite weight, night=%s rain=%s', (night, rain, id) => {
    const larvae = baitOf('larvas')
    for (const rod of RODS) {
      const original = new Map(bitePool(BREJO_SPOT, rod.id, night, NO_BAIT, rain))
      for (const [fish] of original) expect(fish.rain).toBe(rain)
      for (const bait of [NO_BAIT, ...BAITS]) {
        const pool = bitePool(BREJO_SPOT, rod.id, night, bait, rain)
        expect(pool.map(([fish]) => fish.id).filter((key) => key in larvae.attracts)).toEqual([id])
        expect(pool.filter(([fish]) => fish.rarity === 'comum').length).toBeGreaterThanOrEqual(2)
        expect(pool.reduce((sum, [, chance]) => sum + chance, 0)).toBeCloseTo(1)
      }
      const target = FISH.find((fish) => fish.id === id)!
      expect(Object.keys(target.spots)).toEqual([BREJO_SPOT])
      const share = original.get(target)!
      for (const [fish, chance] of bitePool(BREJO_SPOT, rod.id, night, larvae, rain)) {
        expect(chance).toBeCloseTo((original.get(fish)! * (fish === target ? 2 : 1)) / (1 + share), 10)
      }
    }
  })

  it('picks fish by their share of the pool', () => {
    const pool = bitePool('rio', 'bambu', false)
    expect(pickFish(pool, 0)?.id).toBe('lambari')
    expect(pickFish(pool, 0.999)?.id).toBe('matrinxa')
  })

  it('gives home fishing spots only to Rio', () => {
    expect(HOME_SPOT_BY_BIOME).toEqual({ rio: 'rio', serra: null, mata: null, campo: null })
  })
})

describe('beta catalogue', () => {
  it('preserves every nonzero spot weight across rods and day/night', () => {
    expect(FISH.filter((f) => f.spots.estrada)).toHaveLength(22)
    for (const rod of RODS)
      for (const spot of SPOTS)
        for (const rain of [false, true])
          for (const night of [false, true]) {
            const pool = new Map(bitePool(spot.id, rod.id, night, NO_BAIT, rain))
            for (const f of FISH) {
              const expected =
                spot.id !== 'barco' && f.rain !== rain
                  ? 0
                  : (f.spots[spot.id]?.[night ? 1 : 0] ?? 0) * ROD_GROUP_WEIGHT[rod.id][f.rod]
              expect(biteWeight(f, spot.id, rod.id, night, NO_BAIT, rain)).toBeCloseTo(expected)
              expect(pool.has(f)).toBe(expected > 0)
            }
          }
  })
  it('distinguishes returning fish from introduced species', () => {
    for (const id of ['piabanha', 'piracanjuba']) expect(PIRACEMA_FISH.has(id)).toBe(true)
    expect(EXOTIC_FISH.has('truta')).toBe(true)
  })
  it('draws size only inside the rolled star band', () => {
    for (const quality of [0, 1, 2, 3]) {
      expect(sizeShare(0, quality)).toBe(SIZE_BANDS[quality])
      expect(sizeShare(0.999, quality)).toBeLessThan(SIZE_BANDS[quality + 1]!)
    }
    const lambari = FISH[0]!
    expect(sizeCm(lambari, 0)).toBe(lambari.size[0])
    expect(sizeCm(lambari, 1)).toBe(lambari.size[1])
  })
})

it.each([
  ['bambu', [94.64, 5.05, 0.31], [94.59, 4.83, 0.59], [96.39, 3.1, 0.51]],
  ['bronze', [70.81, 28.08, 1.11], [70.6, 27.16, 2.24], [78.74, 19.16, 2.11]],
  ['prata', [64.25, 25.27, 10.48], [57.96, 23.25, 18.8], [65.77, 16.34, 17.89]],
] as const)('keeps the bite groups calibrated separately in each water on %s', (rod, home, road, marsh) => {
  for (const [index, group] of RODS.slice(0, 3).entries()) {
    const shareAt = (spot: SpotId) => {
      let total = 0
      for (const rain of [false, true])
        for (const night of [false, true])
          for (const [fish, share] of bitePool(spot, rod, night, NO_BAIT, rain))
            if (fish.rod === group.id) total += share
      return (100 * total) / 4
    }
    expect(shareAt('rio')).toBeCloseTo(home[index]!, 2)
    expect(shareAt('estrada')).toBeCloseTo(road[index]!, 2)
    expect(shareAt(BREJO_SPOT)).toBeCloseTo(marsh[index]!, 2)
  }
})
