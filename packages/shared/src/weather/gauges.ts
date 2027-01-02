import type { Biome } from '../account/biomes'
import { HOUR_MS } from '../constants/time'
import { DEW_BONUS_MS, WET_FLOOR_MS, WET_MAX_MS } from '../farming/soilConstants'
import { soilHourOf } from '../farming/soilWater'
import type { EpochMs } from '../player/PlayerDoc'
import { WEATHER_INSTRUMENT, type WeatherInstrument } from './instruments'
import { weatherCalendarOf, weatherHourOf, weatherHourStart } from './weatherClock'
import type { CellHour } from './weatherHistory'

const HOURS_PER_DAY = 24
const HOURS_PER_WEEK = 7 * HOURS_PER_DAY

/**
 * What the station's instruments read on a farm (#306), worked out by the server from the farm cell's history and the
 * kept forecast; only the instruments the farm has are read.
 */
export interface WeatherGauges {
  /** Barometer: the share (0 to 1) of forecast copies with rain over the farm in the next 6 hours. */
  rainChance?: number
  /** Rain gauge: mm since the Brasília midnight, and over the last 7 days. */
  rainTodayMm?: number
  rainWeekMm?: number
  /** Hygrometer: until when a plot watered now stays wet, if the next day's weather is like the last one's. */
  wetUntil?: EpochMs
}

/** What every map tells a player of their own farm (`FARM_MSG.gauges`). */
export interface GaugesMessage {
  gauges: WeatherGauges
}

/** What the gauges are read from. */
export interface GaugeSource {
  now: EpochMs
  /** The farm cell's history row of a game hour (the hour that ended as that game hour began). */
  rowAt: (hour: number) => CellHour | undefined
  /** The forecast's chance of rain at the farm, undefined before the first forecast. */
  rainChance: number | undefined
  biome: Biome
}

/** Reads the gauges of the instruments a farm has. */
export function readGauges(source: GaugeSource, have: ReadonlySet<WeatherInstrument>): WeatherGauges {
  const gauges: WeatherGauges = {}
  const hour = weatherHourOf(source.now)
  if (have.has(WEATHER_INSTRUMENT.barometer) && source.rainChance !== undefined) gauges.rainChance = source.rainChance
  if (have.has(WEATHER_INSTRUMENT.rainGauge)) {
    const dayStart = hour - weatherCalendarOf(hour).hour
    gauges.rainTodayMm = rainBetween(source.rowAt, dayStart + 1, hour)
    gauges.rainWeekMm = rainBetween(source.rowAt, hour - HOURS_PER_WEEK + 1, hour)
  }
  if (have.has(WEATHER_INSTRUMENT.hygrometer)) gauges.wetUntil = wateringLastsUntil(source)
  return gauges
}

/** The rain of the rows from one game hour to another (inclusive), in mm (each row is an hour's rate). */
function rainBetween(rowAt: GaugeSource['rowAt'], from: number, to: number): number {
  let mm = 0
  for (let hour = from; hour <= to; hour++) mm += rowAt(hour)?.rainMm ?? 0
  return mm
}

/**
 * Until when a plot of a medium-need crop watered now stays wet: the floor, then each coming hour stretches it as the
 * same hour of the day before did (`settleSoilWater`'s rule, rain left out: a guess, never past the ceiling).
 */
export function wateringLastsUntil({ now, rowAt, biome }: GaugeSource): EpochMs {
  const ceiling = now + WET_MAX_MS
  const nowHour = weatherHourOf(now)
  let until = now + WET_FLOOR_MS
  for (let hour = nowHour + 1; weatherHourStart(hour) - HOUR_MS < until; hour++) {
    // The same hour of the day, on the last day the history has.
    const past = hour - HOURS_PER_DAY * Math.ceil((hour - nowHour) / HOURS_PER_DAY)
    const cell = rowAt(past)
    if (!cell) continue
    const soil = soilHourOf(cell, rowAt(past - 1), weatherCalendarOf(hour).hour, biome)
    const gain = soil.stretch * HOUR_MS + (soil.dew ? DEW_BONUS_MS : 0)
    until = Math.min(until + gain, ceiling)
  }
  return until
}
