import { createDocUpgrader } from '../docs/upgradeDoc'
import type { CharacterLook } from '../account'
import type { EpochMs, PlayerId } from '../player/PlayerDoc'

/** The world doc that keeps every player's trees planted and felled for the forest sign (#321). */
export const FOREST_RANKING_DOC_KEY = 'mata-ranking'

/** The two tabs of the forest sign's sheet: who planted trees and who felled them. */
export const FOREST_TALLY = { planted: 'planted', felled: 'felled' } as const
export type ForestTally = (typeof FOREST_TALLY)[keyof typeof FOREST_TALLY]

export const FOREST_RANKING = {
  /** Rows a tab shows; a reader below them gets their own row pinned under the list. */
  shownRows: 20,
} as const

/** One player's trees on the Morro, all-time. Trees on a farm never count here (Lucas 2026-12-25). */
export interface ForestTallyLine {
  /** The character's name at their last tree (names live with the account, not in the player's doc). */
  name: string
  planted: number
  felled: number
  /** When each count last went up: of two equal counts, the one reached first ranks higher. */
  plantedAt: EpochMs
  felledAt: EpochMs
}

export interface ForestRankingDoc {
  v: 2
  players: Record<PlayerId, ForestTallyLine>
  /** The totals of v1, farm and Morro trees mixed: kept, never shown (Lucas 2026-12-25). */
  mixedBefore?: Record<PlayerId, ForestTallyLine>
}

export const upgradeForestRankingDoc = createDocUpgrader<ForestRankingDoc>({
  kind: 'forest ranking doc',
  currentVersion: 2,
  migrations: {
    // v1 counted farm trees too and cannot tell them apart, so the sign starts again from zero.
    1: ({ players }) => ({ players: {}, mixedBefore: players }),
  },
})

export function emptyForestRankingDoc(): ForestRankingDoc {
  return { v: 2, players: {} }
}

/** Counts one tree planted or felled by a player. */
export function tallyForestTree(
  doc: ForestRankingDoc,
  player: { playerId: PlayerId; name: string },
  tally: ForestTally,
  now: EpochMs,
): void {
  const line = (doc.players[player.playerId] ??= {
    name: player.name,
    planted: 0,
    felled: 0,
    plantedAt: 0,
    felledAt: 0,
  })
  line.name = player.name
  if (tally === FOREST_TALLY.planted) {
    line.planted += 1
    line.plantedAt = now
  } else {
    line.felled += 1
    line.felledAt = now
  }
}

/** What a row shows of a player beside their name, read from their doc when the sheet opens. */
export interface ForestRankingPlayer {
  farm: string
  look: CharacterLook
}

export interface ForestRankingRow extends ForestRankingPlayer {
  name: string
  place: number
  count: number
  /** The reader's own row. */
  own: boolean
}

export interface ForestRankingTab {
  rows: ForestRankingRow[]
  /** The reader's row when it is not among `rows` (they are lower down), else null. */
  pinned: ForestRankingRow | null
}

/** The forest sign's answer: how the forest stands and both tabs. */
export interface ForestRankingReply {
  /** Trees standing on the Morro right now, the farms' left out (the rain's pool of #319 adds them). */
  standing: number
  planted: ForestRankingTab
  felled: ForestRankingTab
}

/**
 * One tab of the ranking: only players with at least one tree of that kind, most first, ties to whoever got there
 * first, the first FOREST_RANKING.shownRows rows and the reader's own row pinned when lower. A player the server no
 * longer knows (`playerOf` undefined) is left out.
 */
export function rankForest(
  doc: ForestRankingDoc,
  tally: ForestTally,
  reader: PlayerId,
  playerOf: (id: PlayerId) => ForestRankingPlayer | undefined,
): ForestRankingTab {
  const countOf = (line: ForestTallyLine) => (tally === FOREST_TALLY.planted ? line.planted : line.felled)
  const reachedAt = (line: ForestTallyLine) => (tally === FOREST_TALLY.planted ? line.plantedAt : line.felledAt)
  const ranked = Object.entries(doc.players)
    .filter(([, line]) => countOf(line) > 0)
    .sort(([a, x], [b, y]) => countOf(y) - countOf(x) || reachedAt(x) - reachedAt(y) || a.localeCompare(b))
  const rows: ForestRankingRow[] = []
  let pinned: ForestRankingRow | null = null
  let place = 0
  for (const [id, line] of ranked) {
    const player = playerOf(id)
    if (!player) continue
    place += 1
    const own = id === reader
    if (place > FOREST_RANKING.shownRows && !own) continue
    const row = { ...player, name: line.name, place, count: countOf(line), own }
    if (place <= FOREST_RANKING.shownRows) rows.push(row)
    else pinned = row
    if (pinned) break
  }
  return { rows, pinned }
}

/** Both tabs for one reader. */
export function readForestRanking(
  doc: ForestRankingDoc,
  standing: number,
  reader: PlayerId,
  playerOf: (id: PlayerId) => ForestRankingPlayer | undefined,
): ForestRankingReply {
  return {
    standing,
    planted: rankForest(doc, FOREST_TALLY.planted, reader, playerOf),
    felled: rankForest(doc, FOREST_TALLY.felled, reader, playerOf),
  }
}
