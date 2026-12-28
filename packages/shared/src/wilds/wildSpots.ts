import { orchardFrame } from '../items/treeSapling'
import { BIOME_PACE } from '../constants/biomePace'
import { FORAGE_FRAMES } from '../items/materials'
import { fieldZoneOrigin, GARDEN_START } from '../farming/garden'
import { fenceLines } from '../farming/gardenFence'
import { gardenOrigin } from '../layout/gardenLayout'
import { MAP_ID } from '../maps/mapIds'
import { placedMapPiece, pieceOf } from '../layout/layout'
import { GROUND_TERRAIN } from '../ground/constants'
import type { Ground } from '../ground/Ground'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { tileKey, type EpochMs, type PlayerDoc, type WildPlace, type WildState } from '../player/PlayerDoc'
import { fallenRootOf, fallenTreeLookOf, isFallenTree } from './fallenTrees'
import { pieceAt } from './wildCollision'
import { cellsOfPiece, growthGroundOf, type GrowthGround } from './growthGround'
import { isGrownWildId } from './wildIds'
import {
  isWildFrame,
  MAP_STUMP_TREE,
  TREE_SEED_GROWTH,
  TREE_SEED_TREE,
  treeSeedOf,
  isStumpSapling,
  seedSaplingOf,
  stumpSaplingOf,
  STUMP_SAPLING_LAST_MS,
  stumpRegrowMs,
  WILD_FRAME,
  wildSheetOf,
} from './wildSheets'

/** A wild piece as the map places it: what stands there before the player touches it. */
export interface WildSpot {
  /** The map piece id (Tiled object id): the key of the doc's `wilds`. */
  id: number
  /** The frame the map puts there; what grows back. */
  frame: string
  /** Foot on the ground, in tiles. */
  position: Vec2
  /** The farm cell the foot stands in. */
  u: number
  v: number
  /** Authored forage can be under a building in an older layout or after a pickup. */
  covered?: (doc: PlayerDoc) => boolean
}

/**
 * The farm map's wild pieces, by piece id and by the cell their foot stands in, with what things growing by themselves
 * need from the map (#147): one piece of each wild frame as the shape of its footprint, and the ground that stays put.
 * Built once per map.
 */
export class WildSpots {
  private readonly byId = new Map<number, WildSpot>()
  private readonly byCell = new Map<string, WildSpot[]>()

  constructor(
    spots: readonly WildSpot[],
    private readonly templates: ReadonlyMap<string, MapPiece> = new Map(),
    /** The map's ground for growing (pieces, the gate, the field); none: nothing grows here. */
    readonly growth?: GrowthGround,
    /** The map as drawn, before the doc's layout (#257): what the placement check and growing lay out again. */
    readonly map?: GameMap,
  ) {
    for (const spot of spots) {
      this.byId.set(spot.id, spot)
      const key = tileKey(spot.u, spot.v)
      const list = this.byCell.get(key)
      if (list) list.push(spot)
      else this.byCell.set(key, [spot])
    }
  }

  get(id: number): WildSpot | undefined {
    return this.byId.get(id)
  }

  inCell(u: number, v: number): readonly WildSpot[] {
    return this.byCell.get(tileKey(u, v)) ?? NONE
  }

  all(): IterableIterator<WildSpot> {
    return this.byId.values()
  }

  /**
   * A map piece of this frame (its footprint around its foot), the shape a thing growing as this frame takes. A frame
   * no map piece has (a tree lying blown down, #305) takes its footprint from the map's pieces tileset, foot at 0, 0.
   */
  templateOf(frame: string): MapPiece | undefined {
    const template = this.templates.get(frame)
    if (template) return template
    const footprint = this.map?.footprints?.get(SHAPED_AS[frame] ?? frame)
    return footprint && { id: 0, piece: frame, position: { x: 0, y: 0 }, footprint }
  }
}

/** The pine's saplings are as big as the common ones, which every map's pieces tileset knows. */
const SHAPED_AS: Readonly<Record<string, string>> = {
  [WILD_FRAME.pineSapling]: WILD_FRAME.seedSapling,
  [WILD_FRAME.pineStumpSapling]: WILD_FRAME.stumpSapling,
}

const NONE: readonly WildSpot[] = []

/** A find waits for its own patch to be free. Its original timer keeps running behind the obstruction. */
function forageCovered(map: GameMap, doc: PlayerDoc, u: number, v: number): boolean {
  const { layout } = doc
  const overlaps = (p: MapPiece | undefined) => p && cellsOfPiece(p).some((c) => c.u === u && c.v === v)
  for (const id in layout.moved) if (overlaps(pieceOf(map, layout, { map: Number(id) }))) return true
  for (const p of layout.placed) if (p.map === MAP_ID.farm && overlaps(placedMapPiece(map, p))) return true
  if (layout.secondGarden) {
    const bounds = fenceLines(layout.secondGarden, layout.secondGarden.size ?? GARDEN_START)
    if (u >= bounds.u0 && u <= bounds.u1 && v >= bounds.v0 && v <= bounds.v1) return true
  }
  const field = Object.keys(layout.moved).length ? fieldZoneOrigin(map) : undefined
  if (field) {
    const bounds = fenceLines(gardenOrigin(layout, field), doc.garden ?? GARDEN_START)
    if (u >= bounds.u0 && u <= bounds.u1 && v >= bounds.v0 && v <= bounds.v1) return true
  }
  for (const id in doc.wilds) {
    const state = doc.wilds[id]!
    if (state.stage && state.at && Math.floor(state.at.u) === u && Math.floor(state.at.v) === v) return true
  }
  return false
}

export function wildSpotsOf(map: GameMap): WildSpots {
  const spots: WildSpot[] = []
  const templates = new Map<string, MapPiece>()
  for (const piece of map.pieces) {
    if (piece.scenery || !isWildFrame(piece.piece)) continue
    const u = Math.floor(piece.position.x)
    const v = Math.floor(piece.position.y)
    const spot: WildSpot = { id: piece.id, frame: piece.piece, position: piece.position, u, v }
    if (FORAGE_FRAMES.has(spot.frame)) spot.covered = (doc) => forageCovered(map, doc, u, v)
    spots.push(spot)
    if (!templates.has(piece.piece)) templates.set(piece.piece, piece)
  }
  return new WildSpots(spots, templates, growthGroundOf(map), map)
}

/**
 * A thing that grew by itself or was planted, as its doc entry has it at `now` (its frame is what stands: a planted
 * seed's stage comes from the time, #150, and so does its stump's); null once nothing stands.
 */
export function grownSpot(id: number, state: WildState, now: EpochMs): WildSpot | null {
  if (!state.at || state.stage === null) return null
  const { u, v } = state.at
  const frame =
    plantedTreeNow(state, now)?.stage ?? regrownFrame(state, state.tree ?? TREE_SEED_TREE, now) ?? state.stage
  return { id, frame, position: { x: u, y: v }, u: Math.floor(u), v: Math.floor(v) }
}

/** The things standing that grew by themselves (#147) or were planted (#150), in the doc's order. */
export function grownSpots(doc: PlayerDoc, now: EpochMs): WildSpot[] {
  const grown: WildSpot[] = []
  for (const [key, state] of Object.entries(doc.wilds)) {
    const id = Number(key)
    if (!isGrownWildId(id)) continue
    const spot = grownSpot(id, state, now)
    if (spot) grown.push(spot)
  }
  return grown
}

/** Any wild thing by its `wilds` key, where the doc has it standing: a map piece's spot or a thing that grew. */
export function wildSpotOf(doc: PlayerDoc, spots: WildSpots, id: number, now: EpochMs): WildSpot | undefined {
  const mapSpot = spots.get(id)
  if (mapSpot) return placedSpot(doc, mapSpot)
  const state = doc.wilds[id]
  return (isGrownWildId(id) && state && grownSpot(id, state, now)) || undefined
}

/**
 * Where the farmer works a wild thing from: its foot, or the root of a tree lying blown down (#305), whose foot is in
 * the middle of its long footprint, out of any axe's reach.
 */
export function wildWorkFootOf(
  doc: PlayerDoc,
  ground: Ground,
  spots: WildSpots,
  id: number,
  now: EpochMs,
): Vec2 | undefined {
  const spot = wildSpotOf(doc, spots, id, now)
  if (!spot) return undefined
  const look = fallenTreeLookOf(wildNow(doc, ground, spot, now).stage ?? '')
  if (!look) return spot.position
  const root = fallenRootOf(look, { u: spot.position.x, v: spot.position.y })
  return { x: root.u, y: root.v }
}

/** A grown thing as a piece on the map: its frame's footprint around its foot (for collision and room to grow). */
export function grownPiece(spots: WildSpots, spot: WildSpot): MapPiece | undefined {
  const template = spots.templateOf(spot.frame)
  if (!template) return undefined
  return pieceAt({ ...template, id: spot.id }, { u: spot.position.x, v: spot.position.y })
}

/** The grown things standing, as map pieces (collision blocks their footprints as it does the map's). */
export function grownPieces(doc: PlayerDoc, spots: WildSpots, now: EpochMs): MapPiece[] {
  const pieces: MapPiece[] = []
  for (const spot of grownSpots(doc, now)) {
    const piece = grownPiece(spots, spot)
    if (piece) pieces.push(piece)
  }
  return pieces
}

/**
 * A map piece as it stands now: at its place in the doc, and with the footprint of what stands there when that is not
 * the map's piece but has a shape of its own (a tree lying blown down covers far more ground, #305).
 */
export function standingPieceOf(
  spots: WildSpots,
  piece: MapPiece,
  at: WildPlace | null,
  stage: string | null,
): MapPiece {
  const placed = pieceAt(piece, at)
  if (stage === null || !isFallenTree(stage)) return placed
  const template = spots.templateOf(stage)
  return template ? pieceAt({ ...template, id: piece.id }, { u: placed.position.x, v: placed.position.y }) : placed
}

/** Where a wild thing stands in the doc (null: the map's own spot). */
export function placeOfWild(doc: PlayerDoc, id: number): WildPlace | null {
  return doc.wilds[id]?.at ?? null
}

/**
 * The spot where the doc has it standing: the map's spot itself, or a copy at its new place (#146). Everything that
 * reads where a wild thing is (collision, work, the screen) goes through this.
 */
export function placedSpot(doc: PlayerDoc, spot: WildSpot): WildSpot {
  return placeSpot(spot, placeOfWild(doc, spot.id))
}

/** The spot standing at `at` (null: where the map has it). */
export function placeSpot(spot: WildSpot, at: WildPlace | null | undefined): WildSpot {
  if (!at) return spot
  return { ...spot, position: { x: at.u, y: at.v }, u: Math.floor(at.u), v: Math.floor(at.v) }
}

/** What stands on a wild spot now, and the blows already struck on it. */
export interface WildNow {
  /** The frame standing, as the screen shows it (a stump with its sapling near the end), or null. */
  stage: string | null
  hits: number
  /** When what stands grows back into the spot's own piece (a stump into its tree), or null. */
  regrowAt: EpochMs | null
}

/**
 * The spot as the doc and the time make it: the map's piece until the player cuts it, then what was left, until it
 * grows back. Nothing grows back on a tilled cell (the player chose to farm it), nor what no longer grows back in its
 * place (rocks, #147: a time set by older rules is ignored). A stump the map starts with counts from the farm's first
 * day, like one felled that day (#149).
 */
export function wildNow(doc: PlayerDoc, ground: Ground, spot: WildSpot, now: EpochMs): WildNow {
  if (spot.covered && (isCellTilled(doc, ground, spot) || spot.covered(doc)))
    return { stage: null, hits: 0, regrowAt: doc.wilds[spot.id]?.regrowAt ?? null }
  const state = doc.wilds[spot.id]
  const planted = state && plantedTreeNow(state, now)
  if (planted) return planted
  const stage = state ? state.stage : spot.frame
  const regrowAt = state ? state.regrowAt : regrowAtOfMapStump(doc, spot)
  const grownInto = regrowFrameOf(spot, state)
  if (regrowAt !== null && grownInto !== null && !isCellTilled(doc, ground, placedSpot(doc, spot))) {
    if (now >= regrowAt) return { stage: grownInto, hits: 0, regrowAt: null }
    const sapling = regrownFrame({ stage, regrowAt }, grownInto, now)
    if (sapling) return { stage: sapling, hits: state?.hits ?? 0, regrowAt }
  }
  return { stage, hits: state?.hits ?? 0, regrowAt }
}

/** What a stump left in the ground has grown into by now: its sapling, then its tree; null while it is a bare stump. */
function regrownFrame({ stage, regrowAt }: Pick<WildState, 'stage' | 'regrowAt'>, tree: string, now: EpochMs) {
  if (stage !== WILD_FRAME.stump || regrowAt === null || now < regrowAt - STUMP_SAPLING_LAST_MS) return null
  return now >= regrowAt ? tree : stumpSaplingOf(tree)
}

/**
 * When a stump the map starts with is a tree again (null: not a stump). Every one grows back, the one in the garden's
 * corner too (owner 2026-12-17: "Todos rebrotam").
 */
function regrowAtOfMapStump(doc: PlayerDoc, spot: WildSpot): EpochMs | null {
  if (spot.frame !== WILD_FRAME.stump) return null
  return doc.createdAt + stumpRegrowMs(MAP_STUMP_TREE, BIOME_PACE[doc.farm.biome])
}

/**
 * A planted tree seed as the time makes it (#150): the doc keeps the hole with the seed (`arvore-cova`), when it is a
 * tree (`regrowAt`) and which one if not the small one (`tree`); its sprout and sapling show at the steps of its seed
 * (TREE_SEED_GROWTH). Null for anything else.
 */
export function plantedTreeNow(state: WildState, now: EpochMs): WildNow | null {
  const fruit = orchardFrame(state, now)
  if (fruit) return { stage: fruit, hits: state.hits, regrowAt: state.regrowAt }
  if (state.stage !== WILD_FRAME.seedHole || state.regrowAt === null) return null
  const left = state.regrowAt - now
  const tree = state.tree ?? TREE_SEED_TREE
  if (left <= 0) return { stage: tree, hits: 0, regrowAt: null }
  const { growMs, saplingAtMs, sproutAtMs } = TREE_SEED_GROWTH[treeSeedOf(tree)]
  const grown = growMs - left
  const stage =
    grown >= saplingAtMs ? seedSaplingOf(tree) : grown >= sproutAtMs ? WILD_FRAME.seedSprout : WILD_FRAME.seedHole
  return { stage, hits: 0, regrowAt: state.regrowAt }
}

/** The doc keeps a stump as a stump: its sapling comes from the time (`wildNow`). */
export function storedStage(stage: string | null): string | null {
  return isStumpSapling(stage) ? WILD_FRAME.stump : stage
}

/**
 * The tree a stump on this spot was and grows back into: the one the doc names (a planted big tree's), the map's own,
 * or the small tree for a stump the map starts with and for a planted small tree's.
 */
export function treeOfStump(spot: WildSpot, state: WildState | undefined): string {
  if (state?.tree) return state.tree
  return spot.frame === WILD_FRAME.stump || spot.frame === WILD_FRAME.stumpSapling ? MAP_STUMP_TREE : spot.frame
}

/** What grows back on a spot once its time comes: its own piece (a stump its tree), or null for nothing. */
function regrowFrameOf(spot: WildSpot, state: WildState | undefined): string | null {
  const frame = treeOfStump(spot, state)
  const regrowMs = wildSheetOf(frame)?.after.regrowMs
  return regrowMs === undefined || regrowMs === null ? null : frame
}

function isCellTilled(doc: PlayerDoc, ground: Ground, spot: WildSpot): boolean {
  const tile = doc.tiles[tileKey(spot.u, spot.v)]
  return tile ? tile.tilled : ground.terrainOf(spot.u, spot.v) === GROUND_TERRAIN.tilled
}

/** Whether something wild stands in a farm cell now (weeds must be cut before the cell is tilled or planted). */
export function isWildStandingIn(
  doc: PlayerDoc,
  ground: Ground,
  spots: WildSpots,
  u: number,
  v: number,
  now: EpochMs,
): boolean {
  return wildSpotsInCell(doc, spots, u, v, now).some((spot) => wildNow(doc, ground, spot, now).stage !== null)
}

/**
 * The wild things standing in a farm cell now: the map's that stayed, the ones the doc has moved there and the ones
 * that grew there.
 */
export function wildSpotsInCell(doc: PlayerDoc, spots: WildSpots, u: number, v: number, now: EpochMs): WildSpot[] {
  const here: WildSpot[] = []
  for (const spot of spots.inCell(u, v)) if (!doc.wilds[spot.id]?.at) here.push(spot)
  for (const [key, state] of Object.entries(doc.wilds)) {
    if (!state.at || Math.floor(state.at.u) !== u || Math.floor(state.at.v) !== v) continue
    const id = Number(key)
    const spot = spots.get(id)
    const found = spot ? placeSpot(spot, state.at) : isGrownWildId(id) ? grownSpot(id, state, now) : null
    if (found) here.push(found)
  }
  return here
}

/**
 * The wild things time can change: every one the doc holds, and the stumps the map starts with, which grow back
 * untouched (#149). A visitor's view of the rest is the map's own piece.
 */
export function wildIdsTimeChanges(doc: PlayerDoc, spots: WildSpots): number[] {
  const ids = new Set(Object.keys(doc.wilds).map(Number))
  for (const spot of spots.all()) if (spot.covered || regrowAtOfMapStump(doc, spot) !== null) ids.add(spot.id)
  return [...ids]
}
