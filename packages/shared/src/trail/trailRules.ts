import type { Biome } from '../account/biomes'
import type { WorldPoint } from '../player/PlayerDoc'
import { biomeAt } from '../world/worldMap'

/** Gates on the trail run north to south by the farm's latitude, the west one first on a tie (#337). */
export function sortByTrailOrder<T extends { world: WorldPoint }>(farms: readonly T[]): T[] {
  return [...farms].sort((a, b) => a.world.y - b.world.y || a.world.x - b.world.x)
}

/** A farm's biome on the trail is always read from its point, never from a field that could disagree (#337). */
export function trailBiomeOf(farm: { world: WorldPoint }): Biome | undefined {
  return biomeAt(farm.world)
}
