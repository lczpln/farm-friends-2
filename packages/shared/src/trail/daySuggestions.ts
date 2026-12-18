import type { EpochMs, PlayerId, TrailSuggestions, WorldPoint } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'
import { SUGGESTIONS_MAX } from './trailConstants'
import { eligibleSuggestions, type TrailFarm } from './trailRules'

/**
 * The day's suggested neighbours, kept in the player's doc so gates never jump around (#337 edge case 7): a pick made
 * today stays for the rest of the Brasília day while it is still eligible; one that became a friend, went idle or
 * closed visits leaves (edge cases 5, 6) and an empty slot takes the best eligible farm not shown yet (edge case 1: a
 * newcomer appears the next time the trail loads). A new day starts over from the ranking. Returns the picks, best
 * kept first, and leaves them in `state`.
 */
export function settleDaySuggestions(
  state: TrailSuggestions,
  own: { id: PlayerId; world: WorldPoint },
  friendIds: ReadonlySet<PlayerId>,
  candidates: readonly TrailFarm[],
  now: EpochMs,
): PlayerId[] {
  const day = brazilDay(now)
  const ranked = eligibleSuggestions(own, friendIds, candidates, now).map((farm) => farm.id)
  const eligible = new Set(ranked)
  const picks = state.day === day ? state.ids.filter((id) => eligible.has(id)) : []
  for (const id of ranked) {
    if (picks.length >= SUGGESTIONS_MAX) break
    if (!picks.includes(id)) picks.push(id)
  }
  state.day = day
  state.ids = picks
  return [...picks]
}
