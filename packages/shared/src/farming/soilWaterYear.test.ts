import { beforeAll, describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { BIOMES, type Biome } from '../account/biomes'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { FarmTile } from '../player/PlayerDoc'
import { WORLD_CELLS } from '../world'
import { createWeatherState, stepWeather } from '../weather/stepWeather'
import { weatherHourOf, weatherHourStart } from '../weather/weatherClock'
import { cellHour, recordWeatherHour, type CellHour } from '../weather/weatherHistory'
import { saturation } from '../weather/weatherMath'
import { HOURS_PER_DAY, DAYS_PER_YEAR, blockCells } from '../weather/weatherYearRun'
import { RAIN_WETS_FROM_MM, WET_FLOOR_MS, WET_MAX_MS } from './soilConstants'
import { fillPlot, settleSoilWater, soilHourOf } from './soilWater'
import { HOUR_MS } from '../constants/time'

/**
 * How long a watering lasts in the weather year of #301 (seed 3, one spin-up year, then the measured one), on the first
 * block cell of each biome: plots watered at 14:00 on days without rain, settled hour by hour as the server does.
 */
const SEED = 3
const TEST_TIMEOUT_MS = 300_000
const WATERING_HOUR = 14
const SUMMER_DAYS = (day: number): boolean => day < 59 || day > 340
const WINTER_DAYS = (day: number): boolean => day > 150 && day < 240
const LOOKAHEAD_HOURS = 80
/** What the check holds: the campo's summer plot stays near its floor, the rio's winter plot reaches the ceiling. */
const CAMPO_SUMMER_MEDIAN_MAX_HOURS = 28
const RIO_WINTER_MEDIAN_MIN_HOURS = 35

interface Hour {
  cell: CellHour
  before: CellHour | undefined
  hourOfDay: number
  day: number
}

function simulateHours(): Record<Biome, Hour[]> {
  const hours = Object.fromEntries(BIOMES.map((biome) => [biome, [] as Hour[]])) as Record<Biome, Hour[]>
  let state = createWeatherState(WORLD_CELLS, SEED)
  for (let year = 0; year < 2; year++) {
    for (let day = 0; day < DAYS_PER_YEAR; day++) {
      for (let hourOfDay = 0; hourOfDay < HOURS_PER_DAY; hourOfDay++) {
        state = stepWeather(state, 1, WORLD_CELLS, { day, hour: hourOfDay })
        if (year === 0) continue
        const row = recordWeatherHour(state, day * HOURS_PER_DAY + hourOfDay, saturation)
        for (const biome of BIOMES) {
          const list = hours[biome]
          const cell = cellHour(row, blockCells(biome)[0]!)!
          list.push({ cell, before: list[list.length - 1]?.cell, hourOfDay, day })
        }
      }
    }
  }
  return hours
}

/** Hours a plot watered at list[start] stays wet, stretched hour by hour (no rain: those days are left out). */
function wetHoursFrom(list: Hour[], start: number, biome: Biome): number | undefined {
  let lasts = WET_FLOOR_MS
  for (let offset = 0; offset < LOOKAHEAD_HOURS && start + offset < list.length; offset++) {
    if (offset * HOUR_MS >= lasts) break
    const hour = list[start + offset]!
    if (hour.cell.rainMm >= RAIN_WETS_FROM_MM) return undefined
    const soil = soilHourOf(hour.cell, hour.before, hour.hourOfDay, biome)
    lasts = Math.min(WET_MAX_MS, lasts + (soil.stretch + (soil.dew ? 2 : 0)) * HOUR_MS)
  }
  return lasts / HOUR_MS
}

/** One crop of each water need, which scales how far the weather stretches a plot's water (high, medium, low). */
const CROP_OF_EACH_NEED = ['alface', 'rabanete', 'amendoim']
/** The first game hour of the farm's year (any will do: the weather comes from the simulated rows). */
const FIRST_HOUR = weatherHourOf(Date.UTC(2026, 0, 1, 12))

/** What the measured year did to a farm's plots when each is watered the moment it dries. */
interface FarmYear {
  /** Hours each watering or rain lasted, for the plots that dried. */
  lasted: number[]
  rainHours: number
  /** Plots with less than a whole day of water right after an hour of rain. */
  thirstyAfterRain: number
}

/** Settles a farm through the whole year with the server's own rule. */
function farmYear(list: Hour[], biome: Biome): FarmYear {
  const start = weatherHourStart(FIRST_HOUR)
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome, world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: start,
  })
  doc.soilHour = FIRST_HOUR + 1
  const plots = CROP_OF_EACH_NEED.map((cropId, column): FarmTile => {
    const tile: FarmTile = {
      tilled: true,
      wetUntil: 0,
      crop: { cropId, plantedAt: start, grownMs: 0, checkedAt: start },
    }
    fillPlot(tile, start)
    doc.tiles[`${column},0`] = tile
    return tile
  })
  const hours = list.map((hour) => soilHourOf(hour.cell, hour.before, hour.hourOfDay, biome))
  const year: FarmYear = { lasted: [], rainHours: 0, thirstyAfterRain: 0 }
  let index = 0
  settleSoilWater(doc, { fromHour: doc.soilHour, hours }, undefined, (at) => {
    const rained = list[index++]!.cell.rainMm >= RAIN_WETS_FROM_MM
    if (rained) year.rainHours++
    for (const plot of plots) {
      if (rained && plot.wetUntil < at + WET_FLOOR_MS) year.thirstyAfterRain++
      if (plot.wetUntil > at) continue
      year.lasted.push((plot.wetUntil - plot.filledAt!) / HOUR_MS)
      fillPlot(plot, at)
    }
  })
  return year
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]!
}

describe('a watering in the weather year (#302)', () => {
  let hours: Record<Biome, Hour[]>
  beforeAll(() => {
    hours = simulateHours()
  }, TEST_TIMEOUT_MS)

  it('stays near 24 h on a campo summer afternoon and reaches about 36 h in the rio winter, never outside 24 to 36 h', () => {
    const lasts = (biome: Biome, days: (day: number) => boolean): number[] =>
      hours[biome].flatMap((hour, index) => {
        if (hour.hourOfDay !== WATERING_HOUR || !days(hour.day)) return []
        const result = wetHoursFrom(hours[biome], index, biome)
        return result === undefined ? [] : [result]
      })
    const campoSummer = lasts('campo', SUMMER_DAYS)
    const rioWinter = lasts('rio', WINTER_DAYS)
    expect(campoSummer.length).toBeGreaterThan(5)
    expect(rioWinter.length).toBeGreaterThan(5)
    expect(median(campoSummer)).toBeLessThanOrEqual(CAMPO_SUMMER_MEDIAN_MAX_HOURS)
    expect(median(rioWinter)).toBeGreaterThanOrEqual(RIO_WINTER_MEDIAN_MIN_HOURS)
    for (const hoursWet of [...campoSummer, ...rioWinter]) {
      expect(hoursWet).toBeGreaterThanOrEqual(WET_FLOOR_MS / HOUR_MS)
      expect(hoursWet).toBeLessThanOrEqual(WET_MAX_MS / HOUR_MS)
    }
  })

  it('never dries a plot before 24 h or keeps it past 36 h, and every rain waters every plot, all year in every biome', () => {
    for (const biome of BIOMES) {
      const year = farmYear(hours[biome], biome)
      expect(year.lasted.length, biome).toBeGreaterThan(0)
      expect(Math.min(...year.lasted), biome).toBeGreaterThanOrEqual(WET_FLOOR_MS / HOUR_MS)
      expect(Math.max(...year.lasted), biome).toBeLessThanOrEqual(WET_MAX_MS / HOUR_MS)
      expect(year.rainHours, biome).toBeGreaterThan(0)
      expect(year.thirstyAfterRain, biome).toBe(0)
    }
  })
})
