import type { CollisionGrid } from '../collision/CollisionGrid'
import {
  FOOTPRINT_HALF_SIZE_TILES,
  STAND_BESIDE_FARTHER_COST,
  STAND_BESIDE_GAP_TILES,
  STAND_ON_SPOT_TILES,
} from '../constants/movement'
import { COLLISION_CELLS_PER_TILE } from '../constants/world'
import type { Vec2 } from '../iso/vector'
import { cellPoint, findPath, fitsOn, smoothPath } from './findPath'
import { searchCells } from './searchCells'
import { onUseSide, tilesFromBeside, type UsePlace } from './usePlace'

/**
 * The shortest walk to a free place beside something (Lucas 2026-12-25): on whichever side it is, or among the sides it
 * is used from (USE_SIDES) while one of them can be walked to. Empty when `from` is such a place already, undefined when
 * nowhere within reach of it can be walked to. A place a little farther off, still in reach, is taken when coming closer
 * is a long way round (someone behind a counter). What is used from one spot only is walked to there.
 */
export function findPathBeside(
  grid: CollisionGrid,
  from: Vec2,
  place: UsePlace,
  halfSize: number = FOOTPRINT_HALF_SIZE_TILES,
): Vec2[] | undefined {
  if (place.spot) return findPathToSpot(grid, from, place.spot, halfSize)
  const onSide = onUseSide(place)
  return (onSide && findPathOnSide(grid, from, place, halfSize, onSide)) ?? findPathOnSide(grid, from, place, halfSize)
}

function findPathToSpot(grid: CollisionGrid, from: Vec2, spot: Vec2, halfSize: number): Vec2[] | undefined {
  if (Math.hypot(spot.x - from.x, spot.y - from.y) <= STAND_ON_SPOT_TILES) return []
  const path = findPath(grid, from, spot, halfSize)
  return path.length > 0 ? path : undefined
}

function findPathOnSide(
  grid: CollisionGrid,
  from: Vec2,
  place: UsePlace,
  halfSize: number,
  onSide: (u: number, v: number) => boolean = () => true,
): Vec2[] | undefined {
  const { position, footprint = [], gap = STAND_BESIDE_GAP_TILES } = place
  const toPosition = (u: number, v: number) => Math.hypot(u - position.x, v - position.y)
  const tooFarBy = tilesFromBeside(place)
  if (tooFarBy(from.x, from.y) === 0 && onSide(from.x, from.y)) return []

  const besideRadius = gap + Math.max(0, ...footprint.map((corner) => toPosition(corner.x, corner.y)))
  const cells = searchCells(grid, from, fitsOn(grid, halfSize), {
    estimate: (column, row) =>
      Math.max(0, toPosition(grid.cellCentre(column), grid.cellCentre(row)) - besideRadius) * COLLISION_CELLS_PER_TILE,
    endCost: (column, row) => {
      const u = grid.cellCentre(column)
      const v = grid.cellCentre(row)
      const farther = tooFarBy(u, v)
      if (farther === undefined || !onSide(u, v)) return undefined
      return farther * STAND_BESIDE_FARTHER_COST * COLLISION_CELLS_PER_TILE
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
