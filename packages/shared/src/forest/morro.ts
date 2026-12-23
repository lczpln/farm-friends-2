import { createDocUpgrader } from '../docs/upgradeDoc'
import type { CutResult } from '../wilds/wilds'
import type { GameMap } from '../maps/GameMap'
import { blockFarmGround } from '../wilds/wildCollision'
import { isTreeFrame, WILD_FRAME } from '../wilds/wildSheets'

export const FOREST_ROOM_NAME = 'forest'
export const FOREST_ROOM_JOIN_PATH = '/api/rooms/forest'
export const FOREST_DOC_KEY = 'morro'
export const FOREST_NAME = 'Morro de todos'
export const FOREST_MSG = {
  work: 'forest-work',
  done: 'forest-done',
  result: 'forest-result',
  /** Asks for the forest sign's ranking (#321); the room answers `ranking` with a ForestRankingReply. */
  readRanking: 'forest-read-ranking',
  ranking: 'forest-ranking',
} as const
/** The sign at the Morro's entrance that shows who planted and who felled (#321). */
export const FOREST_SIGN_PIECE = 'placa'
export const FOREST_TAKEN = 'forest-taken'
export const FOREST_SEED = 'plantTree'
export interface ForestWork {
  seq: number
  pieceId: number
  stage: string | null
}
export interface ForestEffect {
  pieceId: number
  playerId: string
  cut?: CutResult
}
export interface ForestResult {
  seq: number
  refusal: string | null
}
export interface ForestTree {
  stage: string | null
  hits: number
  regrowAt: number | null
  tree: string
}
export interface ForestDoc {
  v: 1
  day: number
  trees: Record<string, ForestTree>
}
export const upgradeForestDoc = createDocUpgrader<ForestDoc>({ kind: 'forest doc', currentVersion: 1, migrations: {} })
export function forestStanding(stage: string | null): boolean {
  return stage !== null && (isTreeFrame(stage) || stage === WILD_FRAME.seedHole || stage === WILD_FRAME.seedSapling)
}
/** The authored spots keep the same footprint until their stump is pulled. */
export function blockForest(map: GameMap, empty: (id: number) => boolean): void {
  blockFarmGround(
    map.collision,
    map,
    (p) => (empty(p.id) ? { cleared: true } : { cleared: false, at: null }),
    [],
    [],
    true,
  )
}
