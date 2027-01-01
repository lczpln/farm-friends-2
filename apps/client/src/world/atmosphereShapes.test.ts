import { describe, expect, it } from 'vitest'
import { VIGNETTE } from '../constants/atmosphere'
import { cloudAt, cloudPuffs, driftAt, vignetteAt, vignetteParts } from './atmosphereShapes'

describe('the air over the world', () => {
  it('keeps the middle of the screen clear and darkens the corners', () => {
    expect(vignetteAt(180, 320, 360, 640, 0.6, 3)).toBe(0)
    expect(vignetteAt(0, 0, 360, 640, 0.6, 3)).toBeGreaterThan(0.6)
  })

  it.each([
    [360, 780],
    [401, 701],
  ])('draws every dark px of a %i x %i screen once, and leaves out most of its clear middle', (width, height) => {
    const { clearShare, bands, block } = VIGNETTE
    const times = new Uint8Array(width * height)
    for (const part of vignetteParts(width, height, clearShare, block))
      for (let y = part.y; y < part.y + part.height; y++)
        for (let x = part.x; x < part.x + part.width; x++) times[y * width + x]!++
    const missed = times.findIndex(
      (n, i) => n > 1 || (!n && vignetteAt(i % width, Math.floor(i / width), width, height, clearShare, bands) > 0),
    )
    expect(missed).toBe(-1)
    expect(times.filter((n) => n === 0).length).toBeGreaterThan(width * height * 0.45)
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
