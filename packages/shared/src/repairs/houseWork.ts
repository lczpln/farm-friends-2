import { doesPolygonOverlapRect } from '../collision/polygon'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import { FARM_PIECE, PIECE_REACH_TILES, ZONE_KIND } from '../constants/reach'
import { REPAIR_ID } from '../constants/repairs'
import type { Vec2 } from '../iso/vector'
import { USE_POINT_OFFSET } from '../layout/gateWalks'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { reachableCells, reachesNear } from '../pathfinding/reachable'
import type { BuildWhat, PlayerDoc } from '../player/PlayerDoc'
import { repairOfFrame } from './repairPieces'
import { repairLevelOf } from './repairs'

/** How many renovations the farmhouse has had (#201): 0 is the house every farm starts with. */
export function houseTierOf(doc: PlayerDoc): number {
  return repairLevelOf(doc, REPAIR_ID.casa)
}

/** Whether a job of Tio Cedinho's is a renovation of the farmhouse. */
export function isHouseRenovation(what: BuildWhat): boolean {
  return typeof what === 'object' && what.repair === REPAIR_ID.casa
}

/** Whether Tio Cedinho is renovating the farmhouse now. */
export function isHouseUnderWork(doc: PlayerDoc): boolean {
  return doc.builds.some(({ what }) => isHouseRenovation(what))
}

/**
 * Whether Tio works on this very piece now, so it must stay where it is. A placed building's job knows its place; a
 * renovation is of the house wherever it stands, and a repair is of its own piece.
 */
export function isUnderWork(doc: PlayerDoc, piece: MapPiece): boolean {
  if (piece.piece === FARM_PIECE.house && isHouseUnderWork(doc)) return true
  const repair = repairOfFrame(piece.piece)
  if (repair && doc.builds.some(({ what }) => typeof what === 'object' && what.repair === repair)) return true
  const place = doc.builds[0]?.place
  return !!place && place.x === piece.position.x && place.y === piece.position.y
}

/** Where Tio works on the house (tiles). It is a picture only: it blocks nothing and no rule reads it. */
export interface HouseWorkSite {
  /** What he hammers at: the scaffold's middle, or the wall itself where no scaffold fits. */
  place: Vec2
  /** The scaffold's size along u and v; null where there is no room for one. */
  scaffold: Vec2 | null
  /** Where he stands. */
  stand: Vec2
}

const WORK = {
  /** Free ground between the wall and the scaffold, and round Tio. */
  gap: 0.25,
  /** The scaffold runs along the wall: this deep out of it and the longest of these that fits (the art's sizes). */
  depth: 1,
  lengths: [3, 2, 1],
  /** Clear ground wanted round the scaffold, so it never leans on the mailbox or the barrel. */
  margin: 0.2,
  /** Places tried along a wall, and points tried inside a rectangle, this far apart. */
  step: 0.25,
  /** How near Tio must be able to come to his spot from the gate. */
  reach: 0.5,
  /** Alone, he hammers this far from the house's front corner. */
  corner: 1,
  /** He never stands this near the door's step. */
  doorway: 1.2,
} as const

interface Bounds {
  u0: number
  v0: number
  u1: number
  v1: number
}

function boundsOf(piece: MapPiece): Bounds {
  const us = piece.footprint.map((point) => point.x)
  const vs = piece.footprint.map((point) => point.y)
  return { u0: Math.min(...us), v0: Math.min(...vs), u1: Math.max(...us), v1: Math.max(...vs) }
}

/** Whether nothing stands in the way anywhere in a rectangle of ground (outside the map counts as blocked). */
function isClear(map: GameMap, centre: Vec2, size: Vec2): boolean {
  const [u0, v0, u1, v1] = [centre.x - size.x / 2, centre.y - size.y / 2, centre.x + size.x / 2, centre.y + size.y / 2]
  for (let u = u0; u <= u1; u += WORK.step)
    for (let v = v0; v <= v1; v += WORK.step) if (map.collision.isBlockedAt(u, v)) return false
  // A garden's margin and fence stand inside its field's zone.
  return !map.zones.some(({ kind, area }) => kind === ZONE_KIND.plot && doesPolygonOverlapRect(area, u0, v0, u1, v1))
}

/** From one place to another in steps, both ends included. */
function along(from: number, to: number): number[] {
  const steps = Math.max(0, Math.floor(Math.abs(to - from) / WORK.step))
  return Array.from({ length: steps + 1 }, (_, i) => from + Math.sign(to - from) * i * WORK.step)
}

type CanStand = (at: Vec2) => boolean

/**
 * The scaffold stands at the right wall only: the house hides its left and back walls from the player, and in front it
 * would be in the way of the door. The longest that fits, as far back as it can, with Tio in front of it or beside it.
 */
function besideScaffold(map: GameMap, walls: Bounds, canStand: CanStand): HouseWorkSite | undefined {
  const { gap, depth, margin } = WORK
  const x = walls.u1 + gap + depth / 2
  for (const length of WORK.lengths) {
    for (const y of along(walls.v0 + length / 2, walls.v1 - length / 2)) {
      const place = { x, y }
      if (!isClear(map, place, { x: depth, y: length + 2 * margin })) continue
      const front = y + length / 2
      const beside = x + depth / 2 + gap + FOOTPRINT_HALF_SIZE_TILES
      const spots = [
        { x, y: front + gap + FOOTPRINT_HALF_SIZE_TILES },
        ...along(front, y).map((v) => ({ x: beside, y: v })),
      ]
      const stand = spots.find(canStand)
      if (stand) return { place, scaffold: { x: depth, y: length }, stand }
    }
  }
  return undefined
}

/** Tio alone at a wall, the two the player sees first, not at their very corner; in front he keeps off the way to the door. */
function besideWall(walls: Bounds, doorstep: Vec2, canStand: CanStand): HouseWorkSite | undefined {
  const { u0, v0, u1, v1 } = walls
  const out = WORK.gap + FOOTPRINT_HALF_SIZE_TILES
  const spots: HouseWorkSite[] = [
    ...along(v1 - WORK.corner, v0).map((v) => ({
      place: { x: u1, y: v },
      scaffold: null,
      stand: { x: u1 + out, y: v },
    })),
    ...along(u1 - WORK.corner, u0)
      .filter((u) => Math.abs(u - doorstep.x) >= WORK.doorway)
      .map((u) => ({ place: { x: u, y: v1 }, scaffold: null, stand: { x: u, y: v1 + out } })),
    ...along(v1, v0).map((v) => ({ place: { x: u0, y: v }, scaffold: null, stand: { x: u0 - out, y: v } })),
    ...along(u1, u0).map((u) => ({ place: { x: u, y: v0 }, scaffold: null, stand: { x: u, y: v0 - out } })),
  ]
  return spots.find(({ stand }) => canStand(stand))
}

/**
 * Where the renovation is worked at, from where the house stands now (#201). A house with no room for the scaffold is
 * worked on by Tio alone, and one nobody gets near from the gate itself, so there is always a place and an order is
 * never refused for want of one.
 */
export function houseWorkSite(map: GameMap, house: MapPiece, gate: Vec2): HouseWorkSite {
  const walls = boundsOf(house)
  const door = USE_POINT_OFFSET[house.piece] ?? { x: 0, y: 0 }
  const reached = reachableCells(map.collision, gate)
  const body = { x: 2 * FOOTPRINT_HALF_SIZE_TILES, y: 2 * FOOTPRINT_HALF_SIZE_TILES }
  const canStand: CanStand = (at) => isClear(map, at, body) && reachesNear(map.collision, reached, at, WORK.reach)
  return (
    besideScaffold(map, walls, canStand) ??
    besideWall(walls, { x: house.position.x + door.x, y: house.position.y + door.y }, canStand) ?? {
      place: { ...house.position },
      scaffold: null,
      stand: { ...gate },
    }
  )
}

/**
 * Whether somebody stands near enough to the house to lend Tio a hand. Where he works is only drawn, each screen for
 * itself, so any wall will do: within reach of where its scaffold would stand.
 */
export function isByHouseWork(house: MapPiece, at: Vec2, slack: number): boolean {
  const { u0, v0, u1, v1 } = boundsOf(house)
  const away = Math.hypot(Math.max(u0 - at.x, 0, at.x - u1), Math.max(v0 - at.y, 0, at.y - v1))
  return away <= WORK.gap + WORK.depth / 2 + PIECE_REACH_TILES + slack
}
