import { describe, expect, it } from 'vitest'
import { cropById } from '../items/catalogue'
import { CROPS } from '../items/crops'
import { VISIBLE_RAIN_MM } from '../weather/weatherAt'
import { SEASON_SLOWEST } from './climate'
import { growthHourOf, weatherSpeed } from './weatherGrowth'

/** The warmest it may be for the weather to leave frost. */
const FROST_C = 3

describe('a crop in the weather of now (#303, Lucas 2027-01-02)', () => {
  const tomato = cropById('tomate')!.climate

  it('goes by the temperature of the hour and by whether it is raining', () => {
    expect(growthHourOf({ temperature: 16, rainMm: 0 })).toEqual({ meanC: 16, wet: false })
    expect(growthHourOf({ temperature: 16, rainMm: VISIBLE_RAIN_MM })).toEqual({ meanC: 16, wet: true })
    expect(weatherSpeed(tomato, { meanC: 16, wet: false })).toBeCloseTo(0.9375)
    expect(weatherSpeed(tomato, { meanC: 20, wet: false })).toBe(1)
    expect(weatherSpeed(tomato, { meanC: 20, wet: true })).toBeCloseTo(0.875)
    expect(weatherSpeed(tomato, { meanC: -5, wet: true })).toBe(SEASON_SLOWEST)
  })

  it('leaves every crop at the slowest in a frost, as the wiki says', () => {
    for (const crop of CROPS) expect(weatherSpeed(crop.climate, { meanC: FROST_C, wet: false })).toBe(SEASON_SLOWEST)
  })
})
