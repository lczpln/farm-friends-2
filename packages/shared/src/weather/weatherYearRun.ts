import type { Biome } from '../account/biomes'
import { WORLD_CELLS } from '../world'
import { createWeatherState, stepWeather } from './stepWeather'
import type { WeatherState } from './weatherTypes'

/** What the yearly check measures of one biome in the measured year of one seed (#301). */
export interface BiomeYear {
  /** Mean over the biome's block cells. */
  rainMm: number
  monthlyMm: number[]
  /** Hours with at least RAIN_HOUR_MM of rain. */
  rainHours: number
  /** Share (0 to 1) of days with more than RAIN_DAY_MM of rain, in summer (Dec to Feb) and winter (Jun to Aug). */
  summerRainDays: number
  winterRainDays: number
  /** Mean daily highest temperature in summer, the hottest hour of the year, mean daily lowest in winter (°C). */
  summerHigh: number
  hottest: number
  winterLow: number
  /** The longest run of days under RAIN_DAY_MM in any cell. */
  longestDrySpell: number
}

export const BIOME_LIST: readonly Biome[] = ['serra', 'campo', 'rio', 'mata']
export const HOURS_PER_DAY = 24
export const DAYS_PER_YEAR = 365
export const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
/** A day with rain is more than this many mm; a rain hour has this many mm/h or more (#301). */
export const RAIN_DAY_MM = 1
export const RAIN_HOUR_MM = 0.1
const SUMMER_MONTHS = [11, 0, 1]
const WINTER_MONTHS = [5, 6, 7]

const monthOfDay = (day: number): number => {
  let left = day
  for (let month = 0; month < MONTH_DAYS.length; month++) {
    const length = MONTH_DAYS[month] as number
    if (left < length) return month
    left -= length
  }
  return MONTH_DAYS.length - 1
}

export function blockCells(biome: Biome): number[] {
  return WORLD_CELLS.flatMap((cell, index) => (cell.place === 'block' && cell.biome === biome ? [index] : []))
}

/** Changes the state before the measured year starts (cut trees, held cover). */
export type YearSetup = (state: WeatherState) => void

/**
 * Simulates a spin-up year and then the measured year of one seed on the game map and measures every biome's block.
 * `setup` runs once before the spin-up (for the tree scenarios).
 */
export function simulateYear(seed: number, setup?: YearSetup): Record<Biome, BiomeYear> {
  let state = createWeatherState(WORLD_CELLS, seed)
  setup?.(state)
  const blocks = BIOME_LIST.map((biome) => [biome, blockCells(biome)] as const)
  const acc = new Map(
    BIOME_LIST.map((biome) => [
      biome,
      {
        monthlyMm: new Array<number>(12).fill(0),
        rainHours: 0,
        summerDays: 0,
        summerRain: 0,
        winterDays: 0,
        winterRain: 0,
        highSum: 0,
        highCount: 0,
        hottest: -Infinity,
        lowSum: 0,
        lowCount: 0,
        longestDry: 0,
      },
    ]),
  )
  const dry = new Map<number, number>()
  for (let year = 0; year < 2; year++) {
    for (let day = 0; day < DAYS_PER_YEAR; day++) {
      const rain = new Float64Array(WORLD_CELLS.length)
      const high = new Float64Array(WORLD_CELLS.length).fill(-Infinity)
      const low = new Float64Array(WORLD_CELLS.length).fill(Infinity)
      const rainHours = new Float64Array(WORLD_CELLS.length)
      for (let hour = 0; hour < HOURS_PER_DAY; hour++) {
        state = stepWeather(state, 1, WORLD_CELLS, { day: year * DAYS_PER_YEAR + day, hour })
        if (year === 0) continue
        state.cells.forEach((cell, i) => {
          rain[i] = (rain[i] as number) + cell.rainMm
          if (cell.rainMm >= RAIN_HOUR_MM) rainHours[i] = (rainHours[i] as number) + 1
          if (cell.T > (high[i] as number)) high[i] = cell.T
          if (cell.T < (low[i] as number)) low[i] = cell.T
        })
      }
      if (year === 0) continue
      const month = monthOfDay(day)
      for (const [biome, cells] of blocks) {
        const a = acc.get(biome)!
        for (const i of cells) {
          const mm = rain[i] as number
          a.monthlyMm[month] = (a.monthlyMm[month] as number) + mm
          a.rainHours += rainHours[i] as number
          const rainy = mm > RAIN_DAY_MM
          if (SUMMER_MONTHS.includes(month)) {
            a.summerDays++
            if (rainy) a.summerRain++
            a.highSum += high[i] as number
            a.highCount++
            a.hottest = Math.max(a.hottest, high[i] as number)
          }
          if (WINTER_MONTHS.includes(month)) {
            a.winterDays++
            if (rainy) a.winterRain++
            a.lowSum += low[i] as number
            a.lowCount++
          }
          const run = rainy ? 0 : (dry.get(i) ?? 0) + 1
          dry.set(i, run)
          a.longestDry = Math.max(a.longestDry, run)
        }
      }
    }
  }
  return Object.fromEntries(
    BIOME_LIST.map((biome) => {
      const a = acc.get(biome)!
      const cells = blockCells(biome).length
      const year: BiomeYear = {
        rainMm: a.monthlyMm.reduce((sum, mm) => sum + mm, 0) / cells,
        monthlyMm: a.monthlyMm.map((mm) => mm / cells),
        rainHours: a.rainHours / cells,
        summerRainDays: a.summerRain / a.summerDays,
        winterRainDays: a.winterRain / a.winterDays,
        summerHigh: a.highSum / a.highCount,
        hottest: a.hottest,
        winterLow: a.lowSum / a.lowCount,
        longestDrySpell: a.longestDry,
      }
      return [biome, year]
    }),
  ) as Record<Biome, BiomeYear>
}
