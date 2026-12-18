import { describe, expect, it } from 'vitest'
import type { Biome } from '../account/biomes'
import { WORLD_CELLS, WORLD_COLS } from '../world'
import { hillCover } from '../forest/forestPool'
import { setTreeCover } from './treeCover'
import { BIOME_LIST, blockCells, simulateYear, type BiomeYear, type YearSetup } from './weatherYearRun'

/**
 * How the physics answers to tree cover (#301): trees change the rain only through the model's own terms, so cutting
 * them lowers it by itself. Measured on seed 1 (a year takes a while); the bands are the owner's decided table.
 */
const SEEDS = [1]
const TEST_TIMEOUT_MS = 600_000
const CUT_COVER = 0.03
const CAMPO_FARM_COVER = 0.6
const CAMPO_MAP_COVER = 0.15
/** Cutting the Morro de todos: every biome loses this share of its yearly rain (3 to 20 %). */
const MORRO_RAIN_LOSS: readonly [number, number] = [0.03, 0.2]
const MORRO_HOURS_LOSS: readonly [number, number] = [0.03, 0.2]
/** No trees anywhere: rain hours fall by this share in every biome (15 to 45 %). */
const NO_TREES_HOURS_LOSS: readonly [number, number] = [0.15, 0.45]

const refsOf = (indexes: number[]) =>
  indexes.map((index) => ({ x: index % WORLD_COLS, y: Math.floor(index / WORLD_COLS) }))
const morro = refsOf(WORLD_CELLS.flatMap((cell, index) => (cell.isHill ? [index] : [])))
const everywhere = refsOf(WORLD_CELLS.map((_cell, index) => index))
const campoBlock = refsOf(blockCells('campo'))

const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length

function scenario(setup?: YearSetup): Record<Biome, BiomeYear>[] {
  return SEEDS.map((seed) => simulateYear(seed, setup))
}

const loss = (whole: number, cut: number): number => (whole - cut) / whole

describe('trees and rain', () => {
  it(
    'rains less and for fewer hours when the Morro is cut, and much fewer hours with no trees anywhere',
    () => {
      const whole = scenario()
      const cut = scenario((state) => setTreeCover(state, morro, CUT_COVER, { held: true }))
      const none = scenario((state) => setTreeCover(state, everywhere, CUT_COVER, { held: true }))
      for (const biome of BIOME_LIST) {
        const rain = (years: Record<Biome, BiomeYear>[]) => mean(years.map((year) => year[biome].rainMm))
        const hours = (years: Record<Biome, BiomeYear>[]) => mean(years.map((year) => year[biome].rainHours))
        const rainLoss = loss(rain(whole), rain(cut))
        expect(rainLoss).toBeGreaterThan(MORRO_RAIN_LOSS[0])
        expect(rainLoss).toBeLessThan(MORRO_RAIN_LOSS[1])
        const hoursLoss = loss(hours(whole), hours(cut))
        expect(hoursLoss).toBeGreaterThan(MORRO_HOURS_LOSS[0])
        expect(hoursLoss).toBeLessThan(MORRO_HOURS_LOSS[1])
        const noTrees = loss(hours(whole), hours(none))
        expect(noTrees).toBeGreaterThan(NO_TREES_HOURS_LOSS[0])
        expect(noTrees).toBeLessThan(NO_TREES_HOURS_LOSS[1])
      }
    },
    TEST_TIMEOUT_MS,
  )

  it(
    'gives the campo more rain with farm tree cover 0.6 than with the map cover 0.15',
    () => {
      const bare = scenario((state) => setTreeCover(state, campoBlock, CAMPO_MAP_COVER, { held: true }))
      const planted = scenario((state) => setTreeCover(state, campoBlock, CAMPO_FARM_COVER, { held: true }))
      const rain = (years: Record<Biome, BiomeYear>[]) => mean(years.map((year) => year.campo.rainMm))
      expect(rain(planted)).toBeGreaterThan(rain(bare))
    },
    TEST_TIMEOUT_MS,
  )

  it(
    'rains between the whole hill and the bare one when the forest share is half (#319: the response only goes one way)',
    () => {
      const holdHill =
        (share: number): YearSetup =>
        (state) => {
          for (const cell of WORLD_CELLS) {
            if (cell.isHill) setTreeCover(state, [cell], hillCover(cell.f0, share), { held: true })
          }
        }
      const whole = scenario(holdHill(1))
      const half = scenario(holdHill(0.5))
      const bare = scenario(holdHill(0))
      for (const biome of BIOME_LIST) {
        const rain = (years: Record<Biome, BiomeYear>[]) => mean(years.map((year) => year[biome].rainMm))
        expect(rain(half)).toBeLessThanOrEqual(rain(whole))
        expect(rain(half)).toBeGreaterThanOrEqual(rain(bare))
      }
    },
    TEST_TIMEOUT_MS,
  )
})
