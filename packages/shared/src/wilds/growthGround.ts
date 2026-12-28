import { doesPolygonOverlapRect, type GroundPolygon } from '../collision/polygon'
import { ZONE_KIND } from '../constants/reach'
import { fieldZoneOrigin } from '../farming/garden'
import { fenceCellsOfEveryStep } from '../farming/gardenFence'
import type { GameMap, MapPiece } from '../maps/GameMap'
import type { FenceRun } from '../player/PlayerDoc'
import { coverOf, type Cover } from './pieceBoxes'
import { isWildFrame } from './wildSheets'

/** Nothing grows within this many tiles of a door (the gate): a visitor waits there, the dog runs up (#209). */
export const GATE_CLEAR_TILES = 2
/** How far (tiles) a footprint must reach into a cell to cover it, so a footprint ending on a cell's edge covers none. */
const COVER_TOLERANCE_TILES = 1e-6

/** A farm cell (whole tiles). */
export interface Cell {
  u: number
  v: number
}

/** The cell a ground point (tiles) lies in. */
export function cellOf(u: number, v: number): Cell {
  return { u: Math.floor(u), v: Math.floor(v) }
}

/** Every cell a polygon (tiles) covers any part of. */
export function cellsUnder(polygon: GroundPolygon): Cell[] {
  if (polygon.length === 0) return []
  let minU = Infinity
  let minV = Infinity
  let maxU = -Infinity
  let maxV = -Infinity
  for (const point of polygon) {
    minU = Math.min(minU, point.x)
    minV = Math.min(minV, point.y)
    maxU = Math.max(maxU, point.x)
    maxV = Math.max(maxV, point.y)
  }
  const cells: Cell[] = []
  for (let v = Math.floor(minV); v <= Math.floor(maxV); v++) {
    for (let u = Math.floor(minU); u <= Math.floor(maxU); u++) {
      const covers = doesPolygonOverlapRect(
        polygon,
        u + COVER_TOLERANCE_TILES,
        v + COVER_TOLERANCE_TILES,
        u + 1 - COVER_TOLERANCE_TILES,
        v + 1 - COVER_TOLERANCE_TILES,
      )
      if (covers) cells.push({ u, v })
    }
  }
  return cells
}

/** The cells a piece takes: the one its foot stands in and every one its footprint covers. */
export function cellsOfPiece(piece: Pick<MapPiece, 'position' | 'footprint'>): Cell[] {
  const foot = cellOf(piece.position.x, piece.position.y)
  const cells = cellsUnder(piece.footprint)
  if (!cells.some((cell) => cell.u === foot.u && cell.v === foot.v)) cells.push(foot)
  return cells
}

/**
 * What of a farm map stays put while wild things grow (#147): cells under the footprint of a piece that is not wild
 * (house, well), the garden fence at every step, the map's extra blockers (water's edge), and cells where nothing may grow even when empty (near the
 * gate, the field the fenced garden grows in). Built once per map.
 */
export class GrowthGround {
  /** Cells something stands on: nothing grows on them or beside them. */
  private readonly taken: Uint8Array
  /** Cells where nothing grows, though something may grow beside them. */
  private readonly closed: Uint8Array
  /** Tall pieces that stay put, whose pictures hide what grows behind them. */
  readonly covers: Cover[] = []
  /** The decoration fence: nothing wider than a cell grows through it. */
  fence: readonly FenceRun[] = []

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.taken = new Uint8Array(width * height)
    this.closed = new Uint8Array(width * height)
  }

  contains(u: number, v: number): boolean {
    return u >= 0 && v >= 0 && u < this.width && v < this.height
  }

  take(u: number, v: number): void {
    if (this.contains(u, v)) this.taken[v * this.width + u] = 1
  }

  close(u: number, v: number): void {
    if (this.contains(u, v)) this.closed[v * this.width + u] = 1
  }

  isTaken(u: number, v: number): boolean {
    return this.contains(u, v) && this.taken[v * this.width + u] === 1
  }

  isClosed(u: number, v: number): boolean {
    return !this.contains(u, v) || this.closed[v * this.width + u] === 1
  }
}

/** `standsNot`: pieces of the map that are not there on this farm, so their ground is free. */
export function growthGroundOf(map: GameMap, standsNot: (piece: MapPiece) => boolean = () => false): GrowthGround {
  const ground = new GrowthGround(map.widthTiles, map.heightTiles)
  for (const piece of map.pieces) {
    // Wild pieces come and go: the draw reads them from the doc. Ground dressing (tufts, flowers, pebbles) has no
    // footprint and is grass to grow on.
    if ((!piece.scenery && isWildFrame(piece.piece)) || piece.footprint.length === 0) continue
    if (standsNot(piece)) continue
    for (const cell of cellsOfPiece(piece)) ground.take(cell.u, cell.v)
    const cover = coverOf(piece.piece, piece.position.x, piece.position.y)
    if (cover) ground.covers.push(cover)
  }
  for (const blocker of map.blockers) for (const cell of cellsUnder(blocker)) ground.take(cell.u, cell.v)
  for (const door of map.doors) {
    for (const cell of cellsUnder(door.area)) closeAround(ground, cell, GATE_CLEAR_TILES)
  }
  // The fenced garden grows inside the field zone, so nothing grows anywhere in it.
  for (const zone of map.zones) {
    if (zone.kind !== ZONE_KIND.plot) continue
    for (const cell of cellsUnder(zone.area)) ground.close(cell.u, cell.v)
  }
  // The garden's fence is drawn from the doc, not the map: what its runs stand on at any step stays free (#314).
  const origin = fieldZoneOrigin(map)
  if (origin) for (const cell of fenceCellsOfEveryStep(origin)) ground.take(cell.u, cell.v)
  return ground
}

/** Closes every cell within `tiles` (Chebyshev) of a cell. */
function closeAround(ground: GrowthGround, cell: Cell, tiles: number): void {
  for (let v = cell.v - tiles; v <= cell.v + tiles; v++) {
    for (let u = cell.u - tiles; u <= cell.u + tiles; u++) ground.close(u, v)
  }
}
