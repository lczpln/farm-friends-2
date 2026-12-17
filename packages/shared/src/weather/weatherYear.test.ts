import { describe, expect, it } from 'vitest'
import type { Biome } from '../account/biomes'
import { WORLD_CELLS } from '../world'
import { createWeatherState, stepWeather } from './stepWeather'

/** The yearly check of #301 on the drawn map: 3 seeds, one spin-up year, then the measured year. */
const SEEDS = [1, 2, 3]
const HOURS_PER_DAY = 24
const DAYS_PER_YEAR = 365
const BIOMES: readonly Biome[] = ['serra', 'campo', 'rio', 'mata']
/** The yearly rain of #301's baseline table (mean of seeds 1 to 3, mm) and how far a biome may stray from it. */
const BASELINE_MM: Record<Biome, number> = { serra: 2263, campo: 1040, rio: 1294, mata: 1505 }
const BASELINE_TOLERANCE = 0.1
const TEST_TIMEOUT_MS = 300_000

function blockCells(biome: Biome): number[] {
  return WORLD_CELLS.flatMap((cell, index) => (cell.place === 'block' && cell.biome === biome ? [index] : []))
}

/** Mean yearly rain (mm) of each biome's block cells in the measured year of one seed. */
function yearlyRain(seed: number): Record<Biome, number> {
  let state = createWeatherState(WORLD_CELLS, seed)
  const total = Object.fromEntries(BIOMES.map((biome) => [biome, 0])) as Record<Biome, number>
  const blocks = BIOMES.map((biome) => [biome, blockCells(biome)] as const)
  for (let year = 0; year < 2; year++) {
    for (let day = 0; day < DAYS_PER_YEAR; day++) {
      for (let hour = 0; hour < HOURS_PER_DAY; hour++) {
        state = stepWeather(state, 1, WORLD_CELLS, { day: year * DAYS_PER_YEAR + day, hour })
        if (year === 0) continue
        for (const [biome, cells] of blocks) {
          for (const index of cells) total[biome] += state.cells[index]?.rainMm ?? 0
        }
      }
    }
  }
  for (const [biome, cells] of blocks) total[biome] /= cells.length
  return total
}

describe('a year of weather on the drawn map', () => {
  it(
    'keeps each biome within 10 % of the #301 baseline yearly rain, campo driest and serra wettest on every seed',
    () => {
      const mean = Object.fromEntries(BIOMES.map((biome) => [biome, 0])) as Record<Biome, number>
      for (const seed of SEEDS) {
        const rain = yearlyRain(seed)
        expect(rain.campo).toBeLessThan(rain.rio)
        expect(rain.rio).toBeLessThan(rain.mata)
        expect(rain.mata).toBeLessThan(rain.serra)
        for (const biome of BIOMES) mean[biome] += rain[biome] / SEEDS.length
      }
      for (const biome of BIOMES) {
        expect(mean[biome]).toBeGreaterThan(BASELINE_MM[biome] * (1 - BASELINE_TOLERANCE))
        expect(mean[biome]).toBeLessThan(BASELINE_MM[biome] * (1 + BASELINE_TOLERANCE))
      }
    },
    TEST_TIMEOUT_MS,
  )
})
