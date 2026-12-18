import type { GrowthSpeed } from '../farming/growth'
import type { CropClimate } from '../items/types'
import type { CellHour } from '../weather/weatherHistory'
import { SEASON_SLOWEST, climateSpeed } from './climate'

/**
 * Crops grow by the real weather (#303, owner 2026-12-16): the weather cell's running 7-day mean temperature takes the
 * place of the biome's monthly mean, a wet week (rain over a threshold) the place of the wet months, and a frost night
 * slows crops until it thaws. The defaults below are mine (the issue's), not the owner's.
 */
export const WEATHER_MEAN_DAYS = 7
export const WEATHER_MEAN_HOURS = WEATHER_MEAN_DAYS * 24
/** A week with at least this much rain (mm) is wet for the crops that hate rain. */
export const WET_WEEK_MM = 15
/** After a frost the cell is cold until it is back above this temperature (°C). */
export const FROST_THAW_ABOVE_C = 3
/** A crop whose coldest comfortable temperature is at or under this shrugs a frost off (owner's pick, #303). */
export const FROST_HARDY_MIN_C = 13

/** What a crop needs to know of the sky at one game hour: the numbers of `growthHourAt`. */
export interface GrowthHour {
  /** Mean temperature (°C) over the last 7 days. */
  meanC: number
  /** At least `WET_WEEK_MM` of rain in the last 7 days. */
  wet: boolean
  /** A frost has hit and the cell has not thawed yet. */
  frost: boolean
}

/**
 * The growth weather of game hour `hour` (row `hour` of the history: the hour that ended as it began) from the rows
 * up to it, or undefined when the history has none of the 7 days (the biome's table counts then). A pure function of
 * the history, so a farm settled once a week and one settled every hour get the same hours.
 */
export function growthHourAt(rowAt: (hour: number) => CellHour | undefined, hour: number): GrowthHour | undefined {
  let tempSum = 0
  let rainSum = 0
  let count = 0
  let frost = false
  let thawed = false
  for (let back = 0; back < WEATHER_MEAN_HOURS; back++) {
    const cell = rowAt(hour - back)
    if (!cell) continue
    tempSum += cell.temperature
    rainSum += cell.rainMm
    count++
    // Walking back: the cell is frozen when a frost came after the last time it was above the thaw line.
    if (!frost && !thawed) {
      if (cell.frost) frost = true
      else if (cell.temperature > FROST_THAW_ABOVE_C) thawed = true
    }
  }
  if (count === 0) return undefined
  return { meanC: tempSum / count, wet: rainSum >= WET_WEEK_MM, frost }
}

/** The speed of a crop in this weather: the climate's fit, or the slowest while a frost holds a crop that is not hardy. */
export function weatherSpeed(climate: CropClimate, hour: GrowthHour): number {
  if (hour.frost && climate.minC > FROST_HARDY_MIN_C) return SEASON_SLOWEST
  return climateSpeed(climate, hour.meanC, hour.wet)
}

/** A growth speed that holds one game hour's weather for as long as it is asked (a piece never crosses a settle). */
export function growthOfHour(hour: GrowthHour): GrowthSpeed {
  return { speedAt: (sheet) => weatherSpeed(sheet.climate, hour), nextChangeAfter: () => Number.POSITIVE_INFINITY }
}
