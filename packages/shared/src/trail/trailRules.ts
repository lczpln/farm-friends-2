import type { Biome } from '../account/biomes'
import type { EpochMs, WorldPoint } from '../player/PlayerDoc'
import { biomeAt } from '../world/worldMap'
import { SUGGESTION_ACTIVE_WITHIN_MS, SUGGESTION_FRIENDS_BELOW, SUGGESTIONS_MAX } from './trailConstants'

/** A farm that may stand on the trail: a friend, or a stranger the server could suggest. */
export interface TrailFarm {
  id: string
  world: WorldPoint
  /** When its owner last played. */
  lastPlayedAt: EpochMs
  /** Closed to visits, blocked or deleted: never suggested (#337 edge case 4). */
  acceptsVisits: boolean
  blocked: boolean
}

/** Gates on the trail run north to south by the farm's latitude, the west one first on a tie (#337). */
export function sortByTrailOrder<T extends { world: WorldPoint }>(farms: readonly T[]): T[] {
  return [...farms].sort((a, b) => a.world.y - b.world.y || a.world.x - b.world.x)
}

/** A farm's biome on the trail is always read from its point, never from a field that could disagree (#337). */
export function trailBiomeOf(farm: { world: WorldPoint }): Biome | undefined {
  return biomeAt(farm.world)
}

function distanceKm(a: WorldPoint, b: WorldPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/**
 * Every farm that may be suggested, best first (#337 edge cases 1-4, 8): none once the player has enough friends; else
 * the eligible farms (not the player, not a friend, not blocked, taking visits, played within a week), those in the
 * player's own biome first, then by straight-line distance, a tie to whoever played last.
 */
export function eligibleSuggestions(
  own: { id: string; world: WorldPoint },
  friendIds: ReadonlySet<string>,
  candidates: readonly TrailFarm[],
  now: EpochMs,
): TrailFarm[] {
  if (friendIds.size >= SUGGESTION_FRIENDS_BELOW) return []
  const ownBiome = trailBiomeOf(own)
  const inOwnBiome = (farm: TrailFarm) => (trailBiomeOf(farm) === ownBiome ? 0 : 1)
  return candidates
    .filter(
      (farm) =>
        farm.id !== own.id &&
        !friendIds.has(farm.id) &&
        !farm.blocked &&
        farm.acceptsVisits &&
        now - farm.lastPlayedAt <= SUGGESTION_ACTIVE_WITHIN_MS,
    )
    .sort(
      (a, b) =>
        inOwnBiome(a) - inOwnBiome(b) ||
        distanceKm(own.world, a.world) - distanceKm(own.world, b.world) ||
        b.lastPlayedAt - a.lastPlayedAt,
    )
}

/** The best suggested neighbours right now: the first of `eligibleSuggestions`, at most two (#337 edge case 9). */
export function rankSuggestions(
  own: { id: string; world: WorldPoint },
  friendIds: ReadonlySet<string>,
  candidates: readonly TrailFarm[],
  now: EpochMs,
): TrailFarm[] {
  return eligibleSuggestions(own, friendIds, candidates, now).slice(0, SUGGESTIONS_MAX)
}
