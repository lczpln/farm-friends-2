import { isPointInPolygon } from '../collision/polygon'
import { ZONE_KIND } from '../constants/reach'
import { GROUND_TERRAIN } from '../ground/constants'
import type { Ground } from '../ground/Ground'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { tileKey, type EpochMs, type PlayerDoc, type WildPlace, type WildState } from '../player/PlayerDoc'
import { pieceAt } from './wildCollision'
import { growthGroundOf, type GrowthGround } from './growthGround'
import { isGrownWildId } from './wildIds'
import {
  isWildFrame,
  MAP_STUMP_TREE,
  TREE_STUMP_REGROW_MS,
  TREE_STUMP_SAPLING_AT_MS,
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
  /**
   * The map puts it in the field zone, where the garden grows: a stump there stays a stump until pulled, so no tree
   * grows inside the garden fence (#149, owner).
   */
  inField?: boolean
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

  /** A map piece of this frame (its footprint around its foot), the shape a thing growing as this frame takes. */
  templateOf(frame: string): MapPiece | undefined {
    return this.templates.get(frame)
  }
}

const NONE: readonly WildSpot[] = []

export function wildSpotsOf(map: GameMap): WildSpots {
  const spots: WildSpot[] = []
  const templates = new Map<string, MapPiece>()
  const field = map.zones.find((zone) => zone.kind === ZONE_KIND.plot)?.area
  for (const piece of map.pieces) {
    if (!isWildFrame(piece.piece)) continue
    const u = Math.floor(piece.position.x)
    const v = Math.floor(piece.position.y)
    const inField = field !== undefined && isPointInPolygon(piece.position.x, piece.position.y, field)
    spots.push({ id: piece.id, frame: piece.piece, position: piece.position, u, v, inField })
    if (!templates.has(piece.piece)) templates.set(piece.piece, piece)
  }
  return new WildSpots(spots, templates, growthGroundOf(map))
}

/** A thing that grew by itself, as its doc entry has it (its frame is what stands); null once nothing stands. */
export function grownSpot(id: number, state: WildState): WildSpot | null {
  if (!state.at || state.stage === null) return null
  const { u, v } = state.at
  return { id, frame: state.stage, position: { x: u, y: v }, u: Math.floor(u), v: Math.floor(v) }
}

/** The things standing that grew by themselves (#147), in the doc's order. */
export function grownSpots(doc: PlayerDoc): WildSpot[] {
  const grown: WildSpot[] = []
  for (const [key, state] of Object.entries(doc.wilds)) {
    const id = Number(key)
    if (!isGrownWildId(id)) continue
    const spot = grownSpot(id, state)
    if (spot) grown.push(spot)
  }
  return grown
}

/** Any wild thing by its `wilds` key, where the doc has it standing: a map piece's spot or a thing that grew. */
export function wildSpotOf(doc: PlayerDoc, spots: WildSpots, id: number): WildSpot | undefined {
  const mapSpot = spots.get(id)
  if (mapSpot) return placedSpot(doc, mapSpot)
  const state = doc.wilds[id]
  return (isGrownWildId(id) && state && grownSpot(id, state)) || undefined
}

/** A grown thing as a piece on the map: its frame's footprint around its foot (for collision and room to grow). */
export function grownPiece(spots: WildSpots, spot: WildSpot): MapPiece | undefined {
  const template = spots.templateOf(spot.frame)
  if (!template) return undefined
  return pieceAt({ ...template, id: spot.id }, { u: spot.position.x, v: spot.position.y })
}

/** The grown things standing, as map pieces (collision blocks their footprints as it does the map's). */
export function grownPieces(doc: PlayerDoc, spots: WildSpots): MapPiece[] {
  const pieces: MapPiece[] = []
  for (const spot of grownSpots(doc)) {
    const piece = grownPiece(spots, spot)
    if (piece) pieces.push(piece)
  }
  return pieces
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
 * place (rocks, #147: a time set by older rules is ignored). A stump the map starts with outside the field counts from
 * the farm's first day, like one felled that day (#149).
 */
export function wildNow(doc: PlayerDoc, ground: Ground, spot: WildSpot, now: EpochMs): WildNow {
  const state = doc.wilds[spot.id]
  const stage = state ? state.stage : spot.frame
  const regrowAt = state ? state.regrowAt : regrowAtOfMapStump(doc, spot)
  const grownInto = regrowFrameOf(spot)
  if (regrowAt !== null && grownInto !== null && !isCellTilled(doc, ground, placedSpot(doc, spot))) {
    if (now >= regrowAt) return { stage: grownInto, hits: 0, regrowAt: null }
    if (stage === WILD_FRAME.stump && now >= regrowAt - TREE_STUMP_REGROW_MS + TREE_STUMP_SAPLING_AT_MS) {
      return { stage: WILD_FRAME.stumpSapling, hits: state?.hits ?? 0, regrowAt }
    }
  }
  return { stage, hits: state?.hits ?? 0, regrowAt }
}

/** When a stump the map starts with is a tree again, or null: not a stump, or in the field (the garden's ground). */
function regrowAtOfMapStump(doc: PlayerDoc, spot: WildSpot): EpochMs | null {
  if (spot.frame !== WILD_FRAME.stump || spot.inField) return null
  return doc.createdAt + TREE_STUMP_REGROW_MS
}

/** The doc keeps a stump as a stump: its sapling comes from the time (`wildNow`). */
export function storedStage(stage: string | null): string | null {
  return stage === WILD_FRAME.stumpSapling ? WILD_FRAME.stump : stage
}

/** What grows back on a spot once its time comes: its own piece (a map stump grows a tree), or null for nothing. */
function regrowFrameOf(spot: WildSpot): string | null {
  const frame = spot.frame === WILD_FRAME.stump ? MAP_STUMP_TREE : spot.frame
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
  return wildSpotsInCell(doc, spots, u, v).some((spot) => wildNow(doc, ground, spot, now).stage !== null)
}

/**
 * The wild things standing in a farm cell now: the map's that stayed, the ones the doc has moved there and the ones
 * that grew there.
 */
export function wildSpotsInCell(doc: PlayerDoc, spots: WildSpots, u: number, v: number): WildSpot[] {
  const here: WildSpot[] = []
  for (const spot of spots.inCell(u, v)) if (!doc.wilds[spot.id]?.at) here.push(spot)
  for (const [key, state] of Object.entries(doc.wilds)) {
    if (!state.at || Math.floor(state.at.u) !== u || Math.floor(state.at.v) !== v) continue
    const id = Number(key)
    const spot = spots.get(id)
    const found = spot ? placeSpot(spot, state.at) : isGrownWildId(id) ? grownSpot(id, state) : null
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
  for (const spot of spots.all()) if (regrowAtOfMapStump(doc, spot) !== null) ids.add(spot.id)
  return [...ids]
}
