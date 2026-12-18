import { describe, expect, it } from 'vitest'
import { HOUR_MS } from '../constants/time'
import { WET_FLOOR_MS, WET_MAX_MS } from '../farming/soilConstants'
import { readGauges, wateringLastsUntil, type GaugeSource } from './gauges'
import { WEATHER_INSTRUMENTS, WEATHER_INSTRUMENT } from './instruments'
import { weatherHourOf, weatherHourStart } from './weatherClock'
import type { CellHour } from './weatherHistory'

const DRY_HOT: CellHour = {
  temperature: 34,
  humidity: 0.2,
  rainMm: 0,
  cloud: 0,
  wind: 3,
  windU: 3,
  windV: 0,
  dew: false,
  frost: false,
  storm: false,
}
const COOL_DAMP: CellHour = { ...DRY_HOT, temperature: 12, humidity: 0.95, cloud: 1, wind: 0, windU: 0 }

/** 15:30 in Brasília: game hour `NOW_HOUR` began at 15:00. */
const NOW_HOUR = weatherHourOf(Date.UTC(2026, 11, 18, 18, 30))
const NOW = weatherHourStart(NOW_HOUR) + HOUR_MS / 2

const source = (rowAt: (hour: number) => CellHour | undefined, rainChance?: number): GaugeSource => ({
  now: NOW,
  rowAt,
  rainChance,
  biome: 'campo',
})

describe('readGauges', () => {
  it('reads nothing a farm with only the thermometer has no instrument for', () => {
    const gauges = readGauges(
      source(() => DRY_HOT, 0.5),
      new Set([WEATHER_INSTRUMENT.thermometer]),
    )
    expect(gauges).toEqual({})
  })

  it('sums the rain since the Brasília midnight and over the last 7 days', () => {
    // 1 mm in every hour of the last 10 days.
    const gauges = readGauges(
      source(() => ({ ...DRY_HOT, rainMm: 1 }), 0.3),
      new Set(WEATHER_INSTRUMENTS),
    )
    // Rows 00:00-01:00 .. 14:00-15:00 and the hour that ended at 15:00 (row 15): 15 hours since midnight.
    expect(gauges.rainTodayMm).toBe(15)
    expect(gauges.rainWeekMm).toBe(7 * 24)
    expect(gauges.rainChance).toBe(0.3)
  })
})

describe('wateringLastsUntil', () => {
  it('lasts the floor when every hour dries the soil, and the ceiling when every hour keeps it', () => {
    expect(wateringLastsUntil(source(() => DRY_HOT))).toBe(NOW + WET_FLOOR_MS)
    expect(wateringLastsUntil(source(() => COOL_DAMP))).toBe(NOW + WET_MAX_MS)
  })

  it('counts nothing for hours the history lost', () => {
    expect(wateringLastsUntil(source(() => undefined))).toBe(NOW + WET_FLOOR_MS)
  })
})
