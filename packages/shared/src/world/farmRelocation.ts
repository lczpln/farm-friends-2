import type { FarmInfo, WorldPoint } from '../player/PlayerDoc'
import { placeFarm } from './farmPlacement'
import { WORLD_VERSION } from './worldConstants'
import { isInBlock } from './worldMap'

/** A farm to check at boot, with a stable key so the moves come out in the same order every time. */
export interface FarmToCheck {
  key: string
  farm: FarmInfo
}

/**
 * The one-time move of #299: every farm placed under an older world layout that stands outside its biome's block is
 * placed again with `placeFarm`, around the farms that already stand right; every checked farm gets the current
 * `worldVersion`, so nothing moves twice. Changes the farms in place and returns the keys of those it touched
 * (moved or only stamped), which the caller saves.
 */
export function relocateOldFarms(farms: readonly FarmToCheck[]): string[] {
  const touched: string[] = []
  const stale = farms.filter(({ farm }) => (farm.worldVersion ?? 0) < WORLD_VERSION)
  const misplaced = new Set(stale.filter(({ farm }) => !isInBlock(farm.world, farm.biome)))
  const taken: WorldPoint[] = farms.filter((entry) => !misplaced.has(entry)).map(({ farm }) => farm.world)

  for (const entry of [...misplaced].sort((a, b) => a.key.localeCompare(b.key))) {
    entry.farm.world = placeFarm(entry.farm.biome, taken)
    taken.push(entry.farm.world)
  }
  for (const entry of stale) {
    entry.farm.worldVersion = WORLD_VERSION
    touched.push(entry.key)
  }
  return touched
}
