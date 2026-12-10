import { describe, expect, it } from 'vitest'
import { cloudAt, cloudPuffs, driftAt, vignetteAt } from './atmosphereShapes'

describe('the air over the world', () => {
  it('keeps the middle of the screen clear and darkens the corners', () => {
    expect(vignetteAt(180, 320, 360, 640, 0.6, 3)).toBe(0)
    expect(vignetteAt(0, 0, 360, 640, 0.6, 3)).toBeGreaterThan(0.6)
  })

  it('casts a cloud shadow thickest at its heart and none beyond its puffs', () => {
    const puffs = cloudPuffs(400, 0.3)
    expect(cloudAt(0, 0, puffs, 2)).toBe(1)
    expect(cloudAt(400, 0, puffs, 2)).toBe(0)
  })

  it('lays every cloud flat on the iso ground, half as tall as wide', () => {
    for (const puff of cloudPuffs(400, 0.8)) expect(puff.radiusY * 2).toBeCloseTo(puff.radiusX)
  })

  it('brings a drifting cloud round again inside its span', () => {
    expect(driftAt(90, 10, 2, 0, 100)).toBe(10)
    expect(driftAt(5, -10, 1, 0, 100)).toBe(95)
  })
})
