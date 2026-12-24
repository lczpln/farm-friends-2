import { describe, expect, it } from 'vitest'
import { CROP_SWAY } from '../constants/motion'
import { blowOnCrops, cropLean, type CropWind } from './cropWind'

const settled = (kmh: number): CropWind => {
  const wind = { strength: 0, waves: 0 }
  for (let ms = 0; ms < 20_000; ms += 100) blowOnCrops(wind, 100, kmh)
  return wind
}
/** Every lean of one crop over a minute of this wind. */
const minuteOf = (kmh: number): number[] => {
  const wind = settled(kmh)
  return Array.from({ length: 600 }, () => {
    blowOnCrops(wind, 100, kmh)
    return cropLean(wind, 300, 200)
  })
}
const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length

describe('crops in the wind', () => {
  it('stand upright on average in calm air and lean the way a strong wind blows', () => {
    expect(mean(minuteOf(0))).toBeCloseTo(0, 2)
    expect(mean(minuteOf(CROP_SWAY.fullKmh))).toBeGreaterThan(CROP_SWAY.windPush / 2)
    expect(mean(minuteOf(-CROP_SWAY.fullKmh))).toBeLessThan(-CROP_SWAY.windPush / 2)
  })

  it('never jump when the wind changes at once', () => {
    const wind = settled(0)
    const before = cropLean(wind, 300, 200)
    blowOnCrops(wind, 16, CROP_SWAY.fullKmh)
    expect(Math.abs(cropLean(wind, 300, 200) - before)).toBeLessThan(0.01)
  })
})
