import { describe, expect, it } from 'vitest'
import {
  BAITS,
  FISH,
  SIZE_BANDS,
  RODS,
  SPOTS,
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
  ['bambu', [95.2, 4.4, 0.4]],
  ['bronze', [73.2, 25.4, 1.5]],
  ['prata', [64.2, 22.7, 13.1]],
] as const)('keeps calibrated group shares on %s across beta waters', (rod, expected) => {
  const spots = SPOTS.filter((s) => s.id !== 'barco')
  for (const [index, group] of RODS.slice(0, 3).entries()) {
    let total = 0
    for (const spot of spots)
      for (const rain of [false, true])
        for (const night of [false, true]) {
          for (const [fish, share] of bitePool(spot.id, rod, night, NO_BAIT, rain))
            if (fish.rod === group.id) total += share
        }
    expect((100 * total) / (4 * spots.length)).toBeCloseTo(expected[index]!, 1)
  }
})
