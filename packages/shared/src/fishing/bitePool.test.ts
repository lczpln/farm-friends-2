import { describe, expect, it } from 'vitest'
import { FISH, QUALITY_CUTS } from './catalogue'
import { bitePool, HOME_SPOT_BY_BIOME, pickFish, sizeCm, sizeQuality, sizeShare } from './bitePool'

describe('bite pool', () => {
  it('sums to 1 and only holds fish of the spot, time and rod', () => {
    const day = bitePool('rio', 'bambu', false, 1)
    expect(day.reduce((s, [, share]) => s + share, 0)).toBeCloseTo(1)
    expect(day.map(([f]) => f.id)).toEqual(['lambari', 'tilapia', 'cara', 'piau'])
    const night = bitePool('rio', 'bambu', true, 1).map(([f]) => f.id)
    expect(night).toContain('bagre')
    expect(night).toContain('mandi')
    expect(bitePool('rio', 'bronze', false, 1).map(([f]) => f.id)).toContain('traira')
  })

  it('picks fish by their share of the pool', () => {
    const pool = bitePool('rio', 'bambu', false, 1)
    expect(pickFish(pool, 0)?.id).toBe('lambari')
    expect(pickFish(pool, 0.999)?.id).toBe('piau')
  })

  it('gives each biome its home spot (Lucas, 2026-12-09); campo has no water', () => {
    expect(HOME_SPOT_BY_BIOME).toEqual({ rio: 'rio', serra: 'corredeira', mata: 'lagoa', campo: null })
  })
})

describe('quality = size', () => {
  it('cuts the size range into the four qualities, a perfect catch one higher', () => {
    expect(sizeQuality(0.1, false)).toBe(0)
    expect(sizeQuality(QUALITY_CUTS[0], false)).toBe(1)
    expect(sizeQuality(0.9, false)).toBe(2)
    expect(sizeQuality(0.99, false)).toBe(3)
    expect(sizeQuality(0.1, true)).toBe(1)
    expect(sizeQuality(0.99, true)).toBe(3)
  })

  it('pushes sizes up with a bonus and maps them into the species range', () => {
    expect(sizeShare(0.5, 0.3)).toBeGreaterThan(0.5)
    const lambari = FISH[0]!
    expect(sizeCm(lambari, 0)).toBe(lambari.size[0])
    expect(sizeCm(lambari, 1)).toBe(lambari.size[1])
  })
})
