import { GROUND_TERRAIN } from '../ground/constants'
import type { Ground } from '../ground/Ground'
import type { Vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'
import { tileKey, type EpochMs, type PlayerDoc, type WildPlace } from '../player/PlayerDoc'
import { isWildFrame } from './wildSheets'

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
}

/** The farm map's wild pieces, by piece id and by the cell their foot stands in. Built once per map. */
export class WildSpots {
  private readonly byId = new Map<number, WildSpot>()
  private readonly byCell = new Map<string, WildSpot[]>()

  constructor(spots: readonly WildSpot[]) {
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
}

const NONE: readonly WildSpot[] = []

export function wildSpotsOf(map: GameMap): WildSpots {
  const spots: WildSpot[] = []
  for (const piece of map.pieces) {
    if (!isWildFrame(piece.piece)) continue
    const u = Math.floor(piece.position.x)
    const v = Math.floor(piece.position.y)
    spots.push({ id: piece.id, frame: piece.piece, position: piece.position, u, v })
  }
  return new WildSpots(spots)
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
  stage: string | null
  hits: number
}

/**
 * The spot as the doc and the time make it: the map's piece until the player cuts it, then what was left, until it
 * grows back. Nothing grows back on a tilled cell (the player chose to farm it).
 */
export function wildNow(doc: PlayerDoc, ground: Ground, spot: WildSpot, now: EpochMs): WildNow {
  const state = doc.wilds[spot.id]
  if (!state) return { stage: spot.frame, hits: 0 }
  if (state.regrowAt !== null && now >= state.regrowAt && !isCellTilled(doc, ground, placedSpot(doc, spot))) {
    return { stage: spot.frame, hits: 0 }
  }
  return { stage: state.stage, hits: state.hits }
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

/** The wild things standing in a farm cell now: the map's that stayed, and the ones the doc has moved there. */
export function wildSpotsInCell(doc: PlayerDoc, spots: WildSpots, u: number, v: number): WildSpot[] {
  const here: WildSpot[] = []
  for (const spot of spots.inCell(u, v)) if (!doc.wilds[spot.id]?.at) here.push(spot)
  for (const [id, state] of Object.entries(doc.wilds)) {
    if (!state.at || Math.floor(state.at.u) !== u || Math.floor(state.at.v) !== v) continue
    const spot = spots.get(Number(id))
    if (spot) here.push(placeSpot(spot, state.at))
  }
  return here
}
