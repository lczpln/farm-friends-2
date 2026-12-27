import { CAUSOS } from '../causoMemories'
import { createDocUpgrader } from '../docs/upgradeDoc'
import type { TreeSeedId } from '../items/treeSeed'
import { atDensity } from '../constants/world'
import type { CutResult } from '../wilds/wilds'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { blockFarmGround } from '../wilds/wildCollision'
import { GROWN_WILD_FIRST_ID } from '../wilds/wildIds'
import { isSeedSapling, isTreeFrame, WILD_FRAME } from '../wilds/wildSheets'

export const FOREST_ROOM_NAME = 'forest'
export const FOREST_ROOM_JOIN_PATH = '/api/rooms/forest'
export const FOREST_DOC_KEY = 'morro'
export const FOREST_NAME = 'Morro de todos'
/** Personal keepsake on the back of the sign. Never a tree, a weather change or a visitor sighting. */
export const FOREST_RAIN_SKETCH = CAUSOS.bilu.ending
export const FOREST_VISITOR_SEEN = CAUSOS.bilu.steps[0]
/** The earlier keepsake is itself proof of access, including on an old save. */
export function rainSketchUnlocked(seen: readonly string[]): boolean {
  return seen.includes(FOREST_RAIN_SKETCH) ? CAUSOS.bilu.replay : seen.includes(FOREST_VISITOR_SEEN)
}
export const FOREST_MSG = {
  work: 'forest-work',
  /** A tree seed for a cell (ForestSowing). */
  plant: 'forest-plant',
  done: 'forest-done',
  result: 'forest-result',
  /** Asks for the forest sign's ranking (#321); the room answers `ranking` with a ForestRankingReply. */
  readRanking: 'forest-read-ranking',
  ranking: 'forest-ranking',
  sawVisitor: 'forest-saw-visitor',
  finishSketch: 'forest-finish-sketch',
} as const
/**
 * Authored adult trunks on maps/morro.tmj with a clear sightline to the face.
 * Side is relative to the trunk, looking at the screen. Other trees disappear under a nearer crown.
 */
export const FOREST_PEEK_SIDE: Readonly<Record<number, 'left' | 'right'>> = {
  3: 'left',
  9: 'left',
  24: 'right',
  50: 'right',
  55: 'right',
  78: 'left',
  91: 'left',
  95: 'left',
  113: 'right',
  132: 'right',
  137: 'right',
  156: 'left',
  159: 'left',
  169: 'right',
  171: 'left',
  178: 'left',
}

export const FOREST_TAKEN = 'forest-taken'
/** Camera bounds in world pixels after excluding the interface. The player may pan away from their farmer. */
export interface ForestViewBounds {
  left: number
  top: number
  right: number
  bottom: number
}
/** The exposed face of the fully extended pose, relative to the trunk. The transparent sprite margins don't count. */
export function visitorFaceInView(tree: number, x: number, y: number, view: ForestViewBounds): boolean {
  const side = FOREST_PEEK_SIDE[tree]
  if (!side) return false
  const centre = x + (side === 'left' ? -1 : 1) * atDensity(9)
  return (
    centre - atDensity(5) >= view.left &&
    centre + atDensity(5) <= view.right &&
    y - atDensity(18) >= view.top &&
    y - atDensity(8) <= view.bottom
  )
}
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
  seedId: TreeSeedId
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
  /** The evening last visited and its tree. A zero records a quiet night. */
  visitor?: { night: number; tree: number }
}
export const upgradeForestDoc = createDocUpgrader<ForestDoc>({
  kind: 'forest doc',
  currentVersion: 2,
  migrations: { 1: (doc) => ({ ...doc, planted: {}, nextId: GROWN_WILD_FIRST_ID }) },
})
export function forestStanding(stage: string | null): boolean {
  return stage !== null && (isTreeFrame(stage) || stage === WILD_FRAME.seedHole || isSeedSapling(stage))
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
