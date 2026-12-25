import type { CollisionGrid } from '../collision/CollisionGrid'
import { closestPointOfPolygon, type GroundPolygon } from '../collision/polygon'
import {
  FOOTPRINT_HALF_SIZE_TILES,
  STAND_BESIDE_FARTHER_COST,
  STAND_BESIDE_GAP_TILES,
  STAND_REACH_MARGIN_TILES,
} from '../constants/movement'
import { PIECE_REACH_TILES } from '../constants/reach'
import { COLLISION_CELLS_PER_TILE } from '../constants/world'
import { vec2, type Vec2 } from '../iso/vector'
import { cellPoint, fitsOn, smoothPath } from './findPath'
import { searchCells } from './searchCells'

/** Something the farmer walks up to and uses, from whichever side is nearest. */
export interface UsePlace {
  /** The point its reach is measured from, in tiles. */
  position: Vec2
  /** The ground it covers; none for a person or a spot. */
  footprint?: GroundPolygon
  /** From how far the action works, in tiles from `position` (PIECE_REACH_TILES when not given). */
  reach?: number
  /** How close the farmer comes, in tiles from its edge (STAND_BESIDE_GAP_TILES when not given). */
  gap?: number
}

/**
 * The shortest walk to a free place beside something, on whichever side it is (Lucas 2026-12-25): empty when `from` is
 * one already, undefined when nowhere within reach of it can be walked to. A place a little farther off, still in
 * reach, is taken when coming closer is a long way round (someone behind a counter).
 */
export function findPathBeside(
  grid: CollisionGrid,
  from: Vec2,
  place: UsePlace,
  halfSize: number = FOOTPRINT_HALF_SIZE_TILES,
): Vec2[] | undefined {
  const { position, footprint = [], reach = PIECE_REACH_TILES, gap = STAND_BESIDE_GAP_TILES } = place
  const closest = vec2()
  const toPosition = (u: number, v: number) => Math.hypot(u - position.x, v - position.y)
  /** Tiles farther than beside it; undefined out of reach. */
  const tooFarBy = (u: number, v: number): number | undefined => {
    if (toPosition(u, v) > reach - STAND_REACH_MARGIN_TILES) return undefined
    const away = footprint.length ? closestPointOfPolygon(u, v, footprint, closest) : toPosition(u, v)
    return Math.max(0, away - gap)
  }
  if (tooFarBy(from.x, from.y) === 0) return []

  const besideRadius = gap + Math.max(0, ...footprint.map((corner) => toPosition(corner.x, corner.y)))
  const cells = searchCells(grid, from, fitsOn(grid, halfSize), {
    estimate: (column, row) =>
      Math.max(0, toPosition(grid.cellCentre(column), grid.cellCentre(row)) - besideRadius) * COLLISION_CELLS_PER_TILE,
    endCost: (column, row) => {
      const farther = tooFarBy(grid.cellCentre(column), grid.cellCentre(row))
      return farther === undefined ? undefined : farther * STAND_BESIDE_FARTHER_COST * COLLISION_CELLS_PER_TILE
    },
  })
  return (
    cells &&
    smoothPath(
      grid,
      from,
      cells.map((id) => cellPoint(grid, id)),
      halfSize,
    )
  )
}
