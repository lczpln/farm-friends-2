import type { CollisionGrid } from '../collision/CollisionGrid'
import { FOOTPRINT_HALF_SIZE_TILES, PATH_CORNER_CLEARANCE_TILES } from '../constants/movement'
import { COLLISION_CELLS_PER_TILE } from '../constants/world'
import { vec2, type Vec2 } from '../iso/vector'
import { octileCells, searchCells, type FitsAt } from './searchCells'

/** How far around a blocked target (in collision cells) to look for the nearest spot the footprint fits. */
const NEAREST_FREE_SEARCH_RADIUS_CELLS = 12

/** Half the side of a collision cell, in tiles. */
const CELL_HALF_SIDE_TILES = 0.5 / COLLISION_CELLS_PER_TILE

/**
 * Finds a walkable path on the ground from `from` to `to` (tile units) for a square footprint.
 * Returns the waypoints after `from` (the last one is the goal, or the nearest reachable free spot to it),
 * or an empty list when nothing is reachable. Runs on a tap, not per frame, so it may allocate.
 */
export function findPath(
  grid: CollisionGrid,
  from: Vec2,
  to: Vec2,
  halfSize: number = FOOTPRINT_HALF_SIZE_TILES,
): Vec2[] {
  const fits = fitsOn(grid, halfSize)
  const goal = nearestFreeCell(grid.cellOf(to.x), grid.cellOf(to.y), fits)
  if (!goal) return []
  const goalTarget = goal.column === grid.cellOf(to.x) && goal.row === grid.cellOf(to.y)
  const goalPoint = goalTarget ? vec2(to.x, to.y) : vec2(grid.cellCentre(goal.column), grid.cellCentre(goal.row))

  if (isWalkClear(grid, from, goalPoint, halfSize)) return [goalPoint]

  const cellPath = searchCells(grid, from, fits, {
    estimate: (column, row) => octileCells(column - goal.column, row - goal.row),
    endCost: (column, row) => (column === goal.column && row === goal.row ? 0 : undefined),
  })
  if (!cellPath?.length) return []
  const points = cellPath.map((id) => cellPoint(grid, id))
  points[points.length - 1] = goalPoint
  return smoothPath(grid, from, points, halfSize)
}

/** Whether the footprint fits on a cell's centre. */
export function fitsOn(grid: CollisionGrid, halfSize: number): FitsAt {
  return (column, row) => !grid.isSquareBlocked(grid.cellCentre(column), grid.cellCentre(row), halfSize)
}

/** The centre of a cell (its id in the grid), in tiles. */
export function cellPoint(grid: CollisionGrid, id: number): Vec2 {
  return vec2(grid.cellCentre(id % grid.columns), grid.cellCentre(Math.floor(id / grid.columns)))
}

function nearestFreeCell(column: number, row: number, fits: FitsAt): { column: number; row: number } | undefined {
  if (fits(column, row)) return { column, row }
  for (let radius = 1; radius <= NEAREST_FREE_SEARCH_RADIUS_CELLS; radius++) {
    let best: { column: number; row: number; distance: number } | undefined
    for (let dRow = -radius; dRow <= radius; dRow++) {
      for (let dColumn = -radius; dColumn <= radius; dColumn++) {
        if (Math.max(Math.abs(dColumn), Math.abs(dRow)) !== radius) continue
        if (!fits(column + dColumn, row + dRow)) continue
        const distance = Math.hypot(dColumn, dRow)
        if (!best || distance < best.distance) best = { column: column + dColumn, row: row + dRow, distance }
      }
    }
    if (best) return { column: best.column, row: best.row }
  }
  return undefined
}

/** Drops waypoints that can be skipped by walking in a straight line (string pulling). */
export function smoothPath(grid: CollisionGrid, from: Vec2, points: Vec2[], halfSize: number): Vec2[] {
  const smoothed: Vec2[] = []
  let anchor = from
  let index = 0
  while (index < points.length) {
    let furthest = index
    for (let candidate = points.length - 1; candidate > index; candidate--) {
      if (isWalkClear(grid, anchor, points[candidate]!, halfSize)) {
        furthest = candidate
        break
      }
    }
    const waypoint = points[furthest]!
    smoothed.push(waypoint)
    anchor = waypoint
    index = furthest + 1
  }
  return smoothed
}

/**
 * Whether a straight walk from `a` to `b` stays clear of every corner: a walker leaves each waypoint a little off it and
 * moves one axis at a time, so a line that only just fits would snag it.
 */
function isWalkClear(grid: CollisionGrid, a: Vec2, b: Vec2, halfSize: number): boolean {
  return isLineClear(grid, a, b, halfSize + PATH_CORNER_CLEARANCE_TILES)
}

/** Whether the footprint can slide in a straight line from `a` to `b`: every cell it sweeps is free. */
export function isLineClear(
  grid: CollisionGrid,
  a: Vec2,
  b: Vec2,
  halfSize: number = FOOTPRINT_HALF_SIZE_TILES,
): boolean {
  if (grid.isSquareBlocked(b.x, b.y, halfSize)) return false
  const firstColumn = grid.cellOf(Math.min(a.x, b.x) - halfSize)
  const lastColumn = grid.cellOf(Math.max(a.x, b.x) + halfSize)
  const firstRow = grid.cellOf(Math.min(a.y, b.y) - halfSize)
  const lastRow = grid.cellOf(Math.max(a.y, b.y) + halfSize)
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      if (grid.isCellBlocked(column, row) && isCellSwept(grid, column, row, a, b, halfSize)) return false
    }
  }
  return true
}

/** Whether a square sliding from `a` to `b` passes over a cell: a time in the move when it covers it on both axes. */
function isCellSwept(grid: CollisionGrid, column: number, row: number, a: Vec2, b: Vec2, halfSize: number): boolean {
  const u = grid.cellCentre(column)
  const v = grid.cellCentre(row)
  const reach = halfSize + CELL_HALF_SIDE_TILES
  const enters = Math.max(0, timeWithin(a.x, b.x, u, reach, 'enters'), timeWithin(a.y, b.y, v, reach, 'enters'))
  const leaves = Math.min(1, timeWithin(a.x, b.x, u, reach, 'leaves'), timeWithin(a.y, b.y, v, reach, 'leaves'))
  return enters < leaves
}

/** When a point moving from `from` (time 0) to `to` (time 1) comes within `reach` of `centre`, or goes out of it. */
function timeWithin(from: number, to: number, centre: number, reach: number, moment: 'enters' | 'leaves'): number {
  const enters = moment === 'enters'
  if (from === to) return Math.abs(from - centre) < reach === enters ? -Infinity : Infinity
  const nearSide = to > from === enters ? centre - reach : centre + reach
  return (nearSide - from) / (to - from)
}
