import {
  emptyForestRankingDoc,
  FOREST_RANKING_DOC_KEY,
  readForestRanking,
  tallyForestTree,
  type EpochMs,
  type ForestRankingDoc,
  type ForestRankingReply,
  type ForestTally,
  type PlayerId,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'

/** Every player's trees planted and felled for the forest sign (#321), made empty the first time it is needed. */
export function forestRankingOf(store: GameStore): ForestRankingDoc {
  const stored = store.getWorldDoc<ForestRankingDoc>(FOREST_RANKING_DOC_KEY)
  if (stored) return stored
  const fresh = emptyForestRankingDoc()
  store.setWorldDoc(FOREST_RANKING_DOC_KEY, fresh)
  return fresh
}

/** Counts a tree a player planted or felled on the Morro (never one on a farm, Lucas 2026-12-25). */
export function tallyTree(
  store: GameStore,
  player: { playerId: PlayerId; name: string },
  tally: ForestTally,
  now: EpochMs,
): void {
  tallyForestTree(forestRankingOf(store), player, tally, now)
  store.markWorldDirty(FOREST_RANKING_DOC_KEY)
}

/** The sign's answer for one reader: farm and look come from each player's doc as it is now. */
export function forestRankingFor(store: GameStore, reader: PlayerId, standing: number): ForestRankingReply {
  return readForestRanking(forestRankingOf(store), standing, reader, (id) => {
    const doc = store.getPlayer(id)
    return doc ? { farm: doc.farm.name, look: doc.look } : undefined
  })
}
