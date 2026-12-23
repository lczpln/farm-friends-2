import type { Biome } from '../account/biomes'
import { WORLD_CELLS } from '../world'
import { RAIN_HOUR_MM, recordRainHour, type RainSpell } from './rainSpells'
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
  /** Mean rain of a summer day with rain, mm. */
  summerRainDayMm: number
  /** Every rain over the biome's cells that began in summer and in winter (#403). */
  summerRains: RainSpell[]
  winterRains: RainSpell[]
  /** Days a month with a storm over a cell, in summer and in winter (#403). */
  summerStormDays: number
  winterStormDays: number
  /** Hours of fog over a cell in the year, and the share of them from NIGHT_FROM_HOUR to NIGHT_TO_HOUR (#403). */
  fogHours: number
  nightFogShare: number
}

export const BIOME_LIST: readonly Biome[] = ['serra', 'campo', 'rio', 'mata']
export const HOURS_PER_DAY = 24
export const DAYS_PER_YEAR = 365
export const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
/** A day with rain is more than this many mm (#301). */
export const RAIN_DAY_MM = 1
/** The night the fog belongs to (Brasília hours), to just after sunrise. */
const NIGHT_FROM_HOUR = 18
const NIGHT_TO_HOUR = 7
const isNight = (hour: number): boolean => hour >= NIGHT_FROM_HOUR || hour < NIGHT_TO_HOUR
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
        summerRainMm: 0,
        winterDays: 0,
        winterRain: 0,
        highSum: 0,
        highCount: 0,
        hottest: -Infinity,
        lowSum: 0,
        lowCount: 0,
        longestDry: 0,
        summerStorms: 0,
        winterStorms: 0,
        fogHours: 0,
        nightFogHours: 0,
      },
    ]),
  )
  const dry = new Map<number, number>()
  const rains = new Map<number, RainSpell[]>(blocks.flatMap(([, cells]) => cells.map((i) => [i, []])))
  for (let year = 0; year < 2; year++) {
    for (let day = 0; day < DAYS_PER_YEAR; day++) {
      const rain = new Float64Array(WORLD_CELLS.length)
      const high = new Float64Array(WORLD_CELLS.length).fill(-Infinity)
      const low = new Float64Array(WORLD_CELLS.length).fill(Infinity)
      const rainHours = new Float64Array(WORLD_CELLS.length)
      const fogHours = new Float64Array(WORLD_CELLS.length)
      const nightFogHours = new Float64Array(WORLD_CELLS.length)
      const stormy = new Set<number>()
      for (let hour = 0; hour < HOURS_PER_DAY; hour++) {
        state = stepWeather(state, 1, WORLD_CELLS, { day: year * DAYS_PER_YEAR + day, hour })
        if (year === 0) continue
        for (const [i, spells] of rains) recordRainHour(spells, state.cells[i]!, day * HOURS_PER_DAY + hour)
        state.cells.forEach((cell, i) => {
          rain[i] = (rain[i] as number) + cell.rainMm
          if (cell.rainMm >= RAIN_HOUR_MM) rainHours[i] = (rainHours[i] as number) + 1
          if (cell.storm) stormy.add(i)
          if (cell.fog) {
            fogHours[i]!++
            if (isNight(hour)) nightFogHours[i]!++
          }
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
          a.fogHours += fogHours[i] as number
          a.nightFogHours += nightFogHours[i] as number
          const rainy = mm > RAIN_DAY_MM
          if (SUMMER_MONTHS.includes(month)) {
            a.summerDays++
            if (stormy.has(i)) a.summerStorms++
            if (rainy) {
              a.summerRain++
              a.summerRainMm += mm
            }
            a.highSum += high[i] as number
            a.highCount++
            a.hottest = Math.max(a.hottest, high[i] as number)
          }
          if (WINTER_MONTHS.includes(month)) {
            a.winterDays++
            if (stormy.has(i)) a.winterStorms++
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
      const rainsIn = (months: number[]): RainSpell[] =>
        blockCells(biome)
          .flatMap((i) => rains.get(i)!)
          .filter((spell) => months.includes(monthOfDay(Math.floor(spell.startHour / HOURS_PER_DAY))))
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
        summerRainDayMm: a.summerRainMm / a.summerRain,
        summerRains: rainsIn(SUMMER_MONTHS),
        winterRains: rainsIn(WINTER_MONTHS),
        summerStormDays: a.summerStorms / cells / SUMMER_MONTHS.length,
        winterStormDays: a.winterStorms / cells / WINTER_MONTHS.length,
        fogHours: a.fogHours / cells,
        nightFogShare: a.nightFogHours / a.fogHours,
      }
      return [biome, year]
    }),
  ) as Record<Biome, BiomeYear>
}
