import type { Biome } from '../account/biomes'
import type { EpochMs, WorldPoint } from '../player/PlayerDoc'
import { BLOCK_ORDER } from '../world/worldConstants'
import { biomeAt } from '../world/worldMap'

/** What decides a farm's place on the trail. */
export interface TrailPlace {
  /** The farm's name: no two farms share one, so it settles two made in the same millisecond. */
  farm: string
  biome: Biome
  createdAt: EpochMs
}

/**
 * Gates on the trail: the biomes north to south and, in each one, the oldest farm first (Lucas 2026-12-23, #671). A new
 * farm always comes last in its biome, so no gate ever changes neighbours; by latitude it would push in between two.
 */
export function sortByTrailOrder<T extends TrailPlace>(farms: readonly T[]): T[] {
  return [...farms].sort(
    (a, b) =>
      BLOCK_ORDER.indexOf(a.biome) - BLOCK_ORDER.indexOf(b.biome) ||
      a.createdAt - b.createdAt ||
      (a.farm < b.farm ? -1 : 1),
  )
}

/** A farm's biome on the trail is always read from its point, never from a field that could disagree (#337). */
export function trailBiomeOf(farm: { world: WorldPoint }): Biome | undefined {
  return biomeAt(farm.world)
}
