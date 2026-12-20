import { describe, expect, it } from 'vitest'
import { FISH, SIZE_BANDS, RODS, SPOTS, ROD_GROUP_WEIGHT, NO_BAIT, PIRACEMA_FISH, EXOTIC_FISH } from './catalogue'
import { bitePool, HOME_SPOT_BY_BIOME, pickFish, sizeCm, biteWeight, sizeShare } from './bitePool'

describe('bite pool', () => {
  it('sums to 1 and only holds fish of the spot, time and rod', () => {
    const day = bitePool('rio', 'bambu', false)
    expect(day.reduce((s, [, share]) => s + share, 0)).toBeCloseTo(1)
    expect(day.map(([f]) => f.id)).toEqual([
      'lambari',
      'tilapia',
      'cara',
      'piau',
      'traira',
      'dourado',
      'pacu',
      'pintado',
    ])
    const night = bitePool('rio', 'bambu', true).map(([f]) => f.id)
    expect(night).toContain('bagre')
    expect(night).toContain('mandi')
    expect(bitePool('rio', 'bronze', false).map(([f]) => f.id)).toContain('traira')
  })

  it('picks fish by their share of the pool', () => {
    const pool = bitePool('rio', 'bambu', false)
    expect(pickFish(pool, 0)?.id).toBe('lambari')
    expect(pickFish(pool, 0.999)?.id).toBe('pintado')
  })

  it('gives each biome its home spot (Lucas, 2026-12-09); campo has no water', () => {
    expect(HOME_SPOT_BY_BIOME).toEqual({ rio: 'rio', serra: 'corredeira', mata: 'lagoa', campo: null })
  })
})

describe('beta catalogue', () => {
  it('preserves every nonzero spot weight across rods and day/night', () => {
    expect(FISH.filter((f) => f.spots.estrada)).toHaveLength(17)
    for (const rod of RODS)
      for (const spot of SPOTS)
        for (const night of [false, true]) {
          const pool = new Map(bitePool(spot.id, rod.id, night))
          for (const f of FISH) {
            const expected = (f.spots[spot.id]?.[night ? 1 : 0] ?? 0) * ROD_GROUP_WEIGHT[rod.id][f.rod]
            expect(biteWeight(f, spot.id, rod.id, night, NO_BAIT)).toBeCloseTo(expected)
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
  ['bambu', [94.6, 4.8, 0.6]],
  ['bronze', [69, 28.9, 2.1]],
  ['prata', [58.1, 24.4, 17.5]],
] as const)('keeps calibrated group shares on %s across beta waters', (rod, expected) => {
  const spots = SPOTS.filter((s) => s.id !== 'barco')
  for (const [index, group] of RODS.slice(0, 3).entries()) {
    let total = 0
    for (const spot of spots)
      for (const night of [false, true]) {
        for (const [fish, share] of bitePool(spot.id, rod, night)) if (fish.rod === group.id) total += share
      }
    expect((100 * total) / (2 * spots.length)).toBeCloseTo(expected[index]!, 1)
  }
})
