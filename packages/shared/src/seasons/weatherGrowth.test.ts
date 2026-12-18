import { describe, expect, it } from 'vitest'
import { cropById } from '../items/catalogue'
import type { CellHour } from '../weather/weatherHistory'
import { SEASON_SLOWEST } from './climate'
import {
  FROST_HARDY_MIN_C,
  FROST_THAW_ABOVE_C,
  WEATHER_MEAN_HOURS,
  WET_WEEK_MM,
  growthHourAt,
  weatherSpeed,
} from './weatherGrowth'

const hourOf = (temperature: number, extra: Partial<CellHour> = {}): CellHour => ({
  temperature,
  humidity: 0.5,
  rainMm: 0,
  cloud: 0,
  wind: 1,
  dew: false,
  frost: false,
  storm: false,
  ...extra,
})

/** A history of `hours` rows ending at hour 1000; `at` can change single hours. */
function history(hours: number, base: CellHour, at: Record<number, CellHour> = {}) {
  return (hour: number): CellHour | undefined => (hour > 1000 || hour <= 1000 - hours ? undefined : (at[hour] ?? base))
}

describe('the growth weather of a game hour (#303)', () => {
  it('is the mean temperature of the last 7 days, and wet from 15 mm of rain in them', () => {
    const rows = history(400, hourOf(20), { 1000: hourOf(20, { rainMm: WET_WEEK_MM }) })
    expect(growthHourAt(rows, 1000)).toEqual({ meanC: 20, wet: true, frost: false })
    expect(growthHourAt(rows, 999)).toEqual({ meanC: 20, wet: false, frost: false })
    // The rain leaves the window after 7 days.
    expect(growthHourAt(rows, 1000 + WEATHER_MEAN_HOURS)).toBeUndefined()
    const cold = history(400, hourOf(10), {
      ...Object.fromEntries(Array.from({ length: 84 }, (_, i) => [1000 - i, hourOf(20)])),
    })
    expect(growthHourAt(cold, 1000)!.meanC).toBeCloseTo(15)
  })

  it('has nothing where the history has no row of the week', () => {
    expect(growthHourAt(() => undefined, 1000)).toBeUndefined()
  })

  it('holds a frost until the cell is back above 3 °C, not before', () => {
    const rows = history(400, hourOf(15), {
      990: hourOf(1, { frost: true }),
      991: hourOf(FROST_THAW_ABOVE_C),
      992: hourOf(2),
      993: hourOf(FROST_THAW_ABOVE_C + 0.5),
    })
    expect(growthHourAt(rows, 990)!.frost).toBe(true)
    expect(growthHourAt(rows, 992)!.frost).toBe(true)
    expect(growthHourAt(rows, 993)!.frost).toBe(false)
    expect(growthHourAt(rows, 989)!.frost).toBe(false)
  })
})

describe('a crop in that weather', () => {
  const frozen = { meanC: 20, wet: false, frost: true }
  const mild = { ...frozen, frost: false }

  it('is slowed by a frost night when it is tender (tomato), not when it is a cold crop (lettuce)', () => {
    const tomato = cropById('tomate')!.climate
    const lettuce = cropById('alface')!.climate
    expect(tomato.minC).toBeGreaterThan(FROST_HARDY_MIN_C)
    expect(lettuce.minC).toBeLessThanOrEqual(FROST_HARDY_MIN_C)
    expect(weatherSpeed(tomato, frozen)).toBe(SEASON_SLOWEST)
    expect(weatherSpeed(tomato, mild)).toBe(1)
    expect(weatherSpeed(lettuce, frozen)).toBe(weatherSpeed(lettuce, mild))
  })

  it('keeps the season rules: fit by temperature, rain hurts rain-haters, never under half speed', () => {
    const tomato = cropById('tomate')!.climate
    expect(weatherSpeed(tomato, { meanC: 16, wet: false, frost: false })).toBeCloseTo(0.875)
    expect(weatherSpeed(tomato, { meanC: 20, wet: true, frost: false })).toBeCloseTo(0.75)
    expect(weatherSpeed(tomato, { meanC: -5, wet: true, frost: true })).toBe(SEASON_SLOWEST)
  })
})
