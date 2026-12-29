import { describe, expect, it } from 'vitest'
import { PLANT_SWAY } from '../constants/motion'
import { blowOnPlants, plantLean, type PlantWind } from './plantWind'

const settled = (kmh: number): PlantWind => {
  const wind = { strength: 0, waves: 0 }
  for (let ms = 0; ms < 20_000; ms += 100) blowOnPlants(wind, 100, kmh)
  return wind
}
/** Every lean of one plant over a minute of this wind. */
const minuteOf = (kmh: number, pace?: number): number[] => {
  const wind = settled(kmh)
  return Array.from({ length: 600 }, () => {
    blowOnPlants(wind, 100, kmh)
    return plantLean(wind, 300, 200, pace)
  })
}
/** Times it goes through upright. */
const swings = (leans: number[]): number => leans.filter((lean, i) => i > 0 && lean > 0 !== leans[i - 1]! > 0).length
const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length

describe('plants in the wind', () => {
  it('stand upright on average in calm air and lean the way a strong wind blows', () => {
    expect(mean(minuteOf(0))).toBeCloseTo(0, 2)
    expect(mean(minuteOf(PLANT_SWAY.fullKmh))).toBeGreaterThan(PLANT_SWAY.windPush / 2)
    expect(mean(minuteOf(-PLANT_SWAY.fullKmh))).toBeLessThan(-PLANT_SWAY.windPush / 2)
  })

  it('go to and fro more slowly the heavier they are, and just as far', () => {
    const [light, heavy] = [minuteOf(0), minuteOf(0, 0.5)]
    expect(swings(heavy)).toBeLessThan(swings(light) * 0.7)
    expect(Math.max(...heavy)).toBeCloseTo(Math.max(...light), 2)
  })

  it('never jump when the wind changes at once', () => {
    const wind = settled(0)
    const before = plantLean(wind, 300, 200)
    blowOnPlants(wind, 16, PLANT_SWAY.fullKmh)
    expect(Math.abs(plantLean(wind, 300, 200) - before)).toBeLessThan(0.01)
  })
})
