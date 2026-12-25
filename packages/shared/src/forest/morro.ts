import { createDocUpgrader } from '../docs/upgradeDoc'
import type { CutResult } from '../wilds/wilds'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { blockFarmGround } from '../wilds/wildCollision'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'
import { isTreeFrame, WILD_FRAME } from '../wilds/wildSheets'

export const FOREST_ROOM_NAME = 'forest'
export const FOREST_ROOM_JOIN_PATH = '/api/rooms/forest'
export const FOREST_DOC_KEY = 'morro'
export const FOREST_NAME = 'Morro de todos'
export const FOREST_MSG = {
  work: 'forest-work',
  /** A tree seed for a cell (ForestSowing). */
  plant: 'forest-plant',
  done: 'forest-done',
  result: 'forest-result',
  /** Asks for the forest sign's ranking (#321); the room answers `ranking` with a ForestRankingReply. */
  readRanking: 'forest-read-ranking',
  ranking: 'forest-ranking',
} as const
export const FOREST_TAKEN = 'forest-taken'
export const FOREST_SEED = 'plantTree'
export interface ForestWork {
  seq: number
  pieceId: number
  stage: string
}
export interface ForestSowing {
  seq: number
  u: number
  v: number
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
/** A tree someone planted on open grass, off the hill's own places: gone for good once its stump is pulled. */
export interface PlantedForestTree extends ForestTree {
  u: number
  v: number
}
export interface ForestDoc {
  v: 2
  day: number
  /** The hill's own places, by map piece. */
  trees: Record<string, ForestTree>
  /** By an id from `nextId`, in the range of a farm's grown things. */
  planted: Record<string, PlantedForestTree>
  nextId: number
}
export const upgradeForestDoc = createDocUpgrader<ForestDoc>({
  kind: 'forest doc',
  currentVersion: 2,
  migrations: { 1: (doc) => ({ ...doc, planted: {}, nextId: GROWN_WILD_FIRST_ID }) },
})
export function forestStanding(stage: string | null): boolean {
  return stage !== null && (isTreeFrame(stage) || stage === WILD_FRAME.seedHole || stage === WILD_FRAME.seedSapling)
}
/** The authored spots keep the same footprint until their stump is pulled. */
export function blockForest(map: GameMap, empty: (id: number) => boolean, planted: readonly MapPiece[]): void {
  blockFarmGround(
    map.collision,
    map,
    (p) => (empty(p.id) ? { cleared: true } : { cleared: false, at: null }),
    planted,
    [],
    true,
  )
}
