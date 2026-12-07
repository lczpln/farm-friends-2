/**
 * Crop seasons for the sims (docs/design/crop-seasons.md). The rules and data live in @ff2/shared (seasons/ and each
 * crop's `climate`); this module keeps the sims' view of them: crops by their pt-BR name and speeds rounded like the
 * Python first pass, so the numbers in the docs do not move.
 */
import { BIOMES as SHARED_BIOMES, CROPS, SEASON_SLOWEST, seasonSpeed, type Biome, type CropClimate } from '@ff2/shared'
import { pyRoundTo } from '../lib/pyFormat'

export type { Biome }
export const BIOMES: readonly Biome[] = SHARED_BIOMES
export const SLOWEST = SEASON_SLOWEST
const SPEED_DIGITS = 3

/** Crop pt-BR name (the sims' key) -> its climate. */
export const CROP_CLIMATE: ReadonlyMap<string, CropClimate> = new Map(CROPS.map((crop) => [crop.name, crop.climate]))

/** Growth speed multiplier (SLOWEST..1) for a crop planted in a biome during a real calendar month. */
export function speed(crop: string, biome: Biome, month: number): number {
  const climate = CROP_CLIMATE.get(crop)
  if (!climate) throw new Error(`no climate for crop ${crop}`)
  return Math.max(SLOWEST, pyRoundTo(seasonSpeed(climate, biome, month), SPEED_DIGITS))
}

/** Crops at full speed in every month of the given set. */
export function fullSpeed(biome: Biome, months: Iterable<number>): string[] {
  const list = [...months]
  return [...CROP_CLIMATE.keys()].filter((crop) => list.every((m) => speed(crop, biome, m) === 1))
}
