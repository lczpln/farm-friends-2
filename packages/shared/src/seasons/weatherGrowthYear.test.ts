import { describe, expect, it } from 'vitest'
import { BIOMES, type Biome } from '../account/biomes'
import { STEADY_CROPS } from '../items/crops'
import { WORLD_CELLS } from '../world'
import { createWeatherState, stepWeather } from '../weather/stepWeather'
import { cellHour, recordWeatherHour, type CellHour } from '../weather/weatherHistory'
import { saturation } from '../weather/weatherMath'
import { DAYS_PER_YEAR, HOURS_PER_DAY, MONTH_DAYS, blockCells } from '../weather/weatherYearRun'
import { seasonSpeed } from './climate'
import { growthHourOf, weatherSpeed } from './weatherGrowth'

/**
 * The crops' balance holds when the weather replaces the monthly table (#303): over the weather year of #301 (seed 3,
 * one spin-up year, then the measured one), on the first block cell of each biome, the mean growth speed of the
 * ladder's crops in each month stays close to the old table's (summer within 0.055; winter up to 0.15 slower, owner's
 * pick). The crops with a role (#324) are balanced against the ladder, never against the table.
 */
const SEED = 3
const TEST_TIMEOUT_MS = 300_000
/** Owner 2026-12-18: the real sky's winter is about 6 °C colder than the old table, so it may be slower by this much, and faster by hardly more than that: a March on Campo, as rain now slows a crop only while it falls (Lucas 2027-01-02). Both are half of what they were, as the weather now costs half. */
const MAX_SLOWER_THAN_TABLE = 0.15
const MAX_FASTER_THAN_TABLE = 0.055
/** No divisor of a day, so every hour of it counts: crops grow by the temperature of the hour. */
const SAMPLE_EVERY_HOURS = 5

function simulateRows(): Record<Biome, CellHour[]> {
  const rows = Object.fromEntries(BIOMES.map((biome) => [biome, [] as CellHour[]])) as Record<Biome, CellHour[]>
  let state = createWeatherState(WORLD_CELLS, SEED)
  for (let year = 0; year < 2; year++) {
    for (let day = 0; day < DAYS_PER_YEAR; day++) {
      for (let hourOfDay = 0; hourOfDay < HOURS_PER_DAY; hourOfDay++) {
        state = stepWeather(state, 1, WORLD_CELLS, { day, hour: hourOfDay })
        const row = recordWeatherHour(
          state,
          year * DAYS_PER_YEAR * HOURS_PER_DAY + day * HOURS_PER_DAY + hourOfDay,
          saturation,
        )
        for (const biome of BIOMES) rows[biome].push(cellHour(row, blockCells(biome)[0]!)!)
      }
    }
  }
  return rows
}

describe('crops by the weather in the weather year (#303)', () => {
  it(
    'keeps each biome month near the old monthly table for the mean of the ladder: at most 0.15 slower (winter), 0.055 faster',
    () => {
      const rows = simulateRows()
      const yearStart = DAYS_PER_YEAR * HOURS_PER_DAY
      const report: string[] = []
      for (const biome of BIOMES) {
        let hour = yearStart
        MONTH_DAYS.forEach((days, month) => {
          let weather = 0
          let table = 0
          let samples = 0
          for (let h = 0; h < days * HOURS_PER_DAY; h += SAMPLE_EVERY_HOURS) {
            const growth = growthHourOf(rows[biome][hour + h]!)
            for (const crop of STEADY_CROPS) {
              weather += weatherSpeed(crop.climate, growth)
              table += seasonSpeed(crop.climate, biome, month + 1)
            }
            samples += STEADY_CROPS.length
          }
          hour += days * HOURS_PER_DAY
          const difference = weather / samples - table / samples
          report.push(
            `${biome} ${month + 1}: weather ${(weather / samples).toFixed(3)} table ${(table / samples).toFixed(3)}`,
          )
          expect(difference, report.at(-1)).toBeGreaterThanOrEqual(-MAX_SLOWER_THAN_TABLE)
          expect(difference, report.at(-1)).toBeLessThanOrEqual(MAX_FASTER_THAN_TABLE)
        })
      }
    },
    TEST_TIMEOUT_MS,
  )
})
