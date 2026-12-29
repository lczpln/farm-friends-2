import type { Biome } from '../account/biomes'
import { HOUR_MS } from '../constants/time'
import { WATER_NEED, type CropSheet } from '../items/types'
import type { EpochMs, FarmTile, PlayerDoc } from '../player/PlayerDoc'
import type { CellHour } from '../weather/weatherHistory'
import { weatherHourStart } from '../weather/weatherClock'
import { cropById } from '../items/catalogue'
import { farmGrowth } from '../seasons/farmGrowth'
import type { GrowthHour } from '../seasons/weatherGrowth'
import { settleGrowth, type GrowthSpeed } from './growth'
import {
  DEW_BONUS_MS,
  EVAPORATION,
  HOUR_TOLD_WITHIN_MS,
  RAIN_WETS_FROM_MM,
  SOIL_DRYING,
  STRETCH_BY_WATER_NEED,
  STRETCH_MAX_HOURS,
  WET_FLOOR_MS,
  WET_MAX_MS,
} from './soilConstants'

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

/** One game hour of one cell, boiled down to what the soil needs (what the server sends to settle a farm). */
export interface SoilHour {
  /** The hour's rain wets every plot. */
  rain: boolean
  /** The night's dew begins this hour. */
  dew: boolean
  /** Hours of extra water per wet hour for a crop of medium need, 0 to STRETCH_MAX_HOURS. */
  stretch: number
  /** The weather the crops grow in from this row until the next (#303); missing where the history has none, and the farm's table counts. */
  grow?: GrowthHour
  /** A storm over the farm ended as this hour began (#305): the wind it blew with, cells per hour east and south. */
  stormPassed?: StormWind
  /** It is dawn and it rained on the farm since the last one (`isWetDawn`). */
  wetDawn?: true
}

/** The wind of a storm's last hour, toward east (u) and south (v) in cells per hour. */
export interface StormWind {
  windU: number
  windV: number
}

/** The evaporation demand of a cell's hour for a biome's soil: 0 (nothing dries) up to 1 and over (everything does). */
export function evaporationDemand(cell: CellHour, hourOfDay: number, biome: Biome): number {
  const temp = clamp01((cell.temperature - EVAPORATION.coolC) / (EVAPORATION.hotC - EVAPORATION.coolC))
  const daylight = hourOfDay >= EVAPORATION.sunriseHour && hourOfDay < EVAPORATION.sunsetHour
  const sun = daylight ? 1 - clamp01(cell.cloud) : 0
  const wind = clamp01(cell.wind / EVAPORATION.windFull)
  const dry = 1 - clamp01(cell.humidity)
  const air = temp * EVAPORATION.tempWeight + sun * EVAPORATION.sunWeight + wind * EVAPORATION.windWeight
  return (air + dry * EVAPORATION.dryWeight) * EVAPORATION.scale * SOIL_DRYING[biome]
}

/** What a cell's hour does to the soil of a biome; `before` is the hour before it (dew counts once a night, a storm ends once, #305). */
export function soilHourOf(cell: CellHour, before: CellHour | undefined, hourOfDay: number, biome: Biome): SoilHour {
  const stretch = Math.min(STRETCH_MAX_HOURS, Math.max(0, 1 - evaporationDemand(cell, hourOfDay, biome)))
  return {
    rain: cell.rainMm >= RAIN_WETS_FROM_MM,
    dew: cell.dew && !before?.dew,
    stretch: Math.round(stretch * 100) / 100,
    ...(before?.storm && !cell.storm && { stormPassed: { windU: before.windU, windV: before.windV } }),
  }
}

/** The hours a farm is settled with: `hours[i]` is the weather history's row of game hour `fromHour + i`, the hour that ended as that game hour began. */
export interface SoilWeather {
  fromHour: number
  hours: SoilHour[]
}

/** Where the farm's water stands at the very latest: a plot filled at `filledAt` never goes past this. */
function ceilingOf(tile: FarmTile): EpochMs {
  return (tile.filledAt ?? tile.wetUntil - WET_FLOOR_MS) + WET_MAX_MS
}

/** The whole floor of a fresh watering (or rain): sets the plot's water and notes when it was filled. */
export function fillPlot(tile: FarmTile, at: EpochMs): void {
  tile.wetUntil = Math.max(tile.wetUntil, at + WET_FLOOR_MS)
  tile.filledAt = at
}

function sheetOf(tile: FarmTile): CropSheet | undefined {
  return tile.crop ? cropById(tile.crop.cropId) : undefined
}

function stretchOf(hour: SoilHour, sheet: CropSheet | undefined): number {
  return hour.stretch * STRETCH_BY_WATER_NEED[sheet?.water ?? WATER_NEED.medium] * HOUR_MS
}

/**
 * Lets the weather of the hours that passed act on every tilled plot, hour by hour (pure: the same hours give the
 * same water on the server and on the client's copy, so a farm nobody opened still got its rain):
 * - rain fills the plot, as a watering would (growth settles first: the plot may have been dry);
 * - on a plot wet at the hour's start, a cool, cloudy, humid hour adds up to half an hour, scaled by the crop's
 *   water need, and a night's dew adds two hours; never past 36 h after its last fill.
 * - the crops grow each hour at the pace known as it began (`doc.growthHour`), then the row's own weather
 *   (`SoilHour.grow`, #303) sets the pace from there on: what has grown is never counted again (Lucas 2026-12-28).
 * A farm being watched hears of the hour a little after it began (`now`): the old pace, already on screen, holds until then.
 * `doc.soilHour` is the next row to settle and moves past the hours given; 0 means the farm was never settled, and
 * only starts counting (the caller gives no hours then: `fromHour` is the next row).
 */
export function settleSoilWater(
  doc: PlayerDoc,
  soil: SoilWeather,
  now?: EpochMs,
  afterHour?: (at: number) => void,
): void {
  const first = doc.soilHour === 0 ? soil.fromHour + soil.hours.length : soil.fromHour
  const hours = doc.soilHour === 0 ? [] : soil.hours
  const growing = Object.values(doc.tiles).filter((tile) => tile.tilled)
  let pace = farmGrowth(doc)
  for (const [index, hour] of hours.entries()) {
    // Row `h` is the weather of the hour that ended at the start of game hour `h` (what the sky's step to `h` made).
    const end = weatherHourStart(first + index)
    const start = end - HOUR_MS
    for (const tile of growing) {
      if (hour.rain) {
        growUpTo([tile], end, pace)
        fillPlot(tile, end)
        continue
      }
      if (tile.wetUntil > start) {
        const gain = stretchOf(hour, sheetOf(tile)) + (hour.dew ? DEW_BONUS_MS : 0)
        tile.wetUntil = Math.max(tile.wetUntil, Math.min(tile.wetUntil + gain, ceilingOf(tile)))
      }
      growUpTo([tile], end, pace)
    }
    afterHour?.(end)
    if (now !== undefined && index === hours.length - 1 && now - end <= HOUR_TOLD_WITHIN_MS)
      growUpTo(growing, now, pace)
    if (hour.grow) doc.growthHour = hour.grow
    else delete doc.growthHour
    pace = farmGrowth(doc)
  }
  doc.soilHour = first + hours.length
}

/** Settles the crops' growth to `at` at this speed. */
function growUpTo(tiles: readonly FarmTile[], at: EpochMs, growth: GrowthSpeed): void {
  for (const tile of tiles) {
    const sheet = sheetOf(tile)
    if (sheet) settleGrowth(tile, sheet, at, growth)
  }
}
