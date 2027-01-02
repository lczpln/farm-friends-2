import type { Biome } from '../account/biomes'
import type { CropClimate } from '../items/types'

/**
 * Crop seasons for M2 (docs/design/crop-seasons.md, decided by Lucas 2026-12-06): no crop is locked to a season.
 * Each biome has a mean temperature and a wet or dry character per real calendar month; a crop's growth speed comes
 * from how well the month fits its climate. From #303 the weather cell's real weather replaces this table (seasons/weatherGrowth.ts); the table stays the fallback where the sky has no data.
 */

export interface BiomeClimate {
  /** Mean temperature (°C) per month, January first. Minas-like: serra ~1200 m, campo the hot cerrado side. */
  meanC: readonly number[]
  /** Wet months (águas), 1 = January: the forest keeps rain longer, the cerrado starts later. */
  wetMonths: ReadonlySet<number>
}

export const BIOME_CLIMATE: Readonly<Record<Biome, BiomeClimate>> = {
  rio: { meanC: [24, 24, 24, 23, 21, 19, 19, 20, 22, 23, 23, 24], wetMonths: new Set([1, 2, 3, 10, 11, 12]) },
  mata: { meanC: [23, 23, 23, 21, 19, 18, 17, 18, 20, 21, 22, 23], wetMonths: new Set([1, 2, 3, 4, 10, 11, 12]) },
  serra: { meanC: [21, 21, 20, 19, 17, 15, 15, 16, 18, 19, 20, 21], wetMonths: new Set([1, 2, 3, 10, 11, 12]) },
  campo: { meanC: [25, 25, 25, 24, 22, 21, 21, 23, 25, 26, 25, 25], wetMonths: new Set([1, 2, 3, 11, 12]) },
}

/** Off-season floor: a crop takes a third more time at most (Lucas 2027-01-02; before, twice as long). Nothing stops or dies. */
export const SEASON_SLOWEST = 0.75
/** Speed lost per °C outside the crop's range (4 °C off reaches the floor). */
export const SEASON_LOSS_PER_DEGREE = 0.0625
/** A rain-hating crop in a wet month grows at this share (a stand-in for M6 fungus). */
export const SEASON_WET_FACTOR = 0.875
export const FULL_SPEED = 1

/** Growth speed (SEASON_SLOWEST..1) of a crop with this climate at a temperature (°C), in a wet spell or not. */
export function climateSpeed(climate: CropClimate, tempC: number, wet: boolean): number {
  const offC = Math.max(climate.minC - tempC, tempC - climate.maxC, 0)
  let fit = FULL_SPEED - SEASON_LOSS_PER_DEGREE * offC
  if (climate.hatesRain && wet) fit *= SEASON_WET_FACTOR
  return Math.max(SEASON_SLOWEST, fit)
}

/** Growth speed (SEASON_SLOWEST..1) of a crop with this climate in a biome during a calendar month (1-12): the table, used where the sky has no data. */
export function seasonSpeed(climate: CropClimate, biome: Biome, month: number): number {
  const { meanC, wetMonths } = BIOME_CLIMATE[biome]
  return climateSpeed(climate, meanC[month - 1]!, wetMonths.has(month))
}
