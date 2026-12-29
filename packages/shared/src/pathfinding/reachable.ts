import type { CollisionGrid } from '../collision/CollisionGrid'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import { PIECE_REACH_TILES } from '../constants/reach'
import type { Vec2 } from '../iso/vector'
import { onUseSide, tilesFromBeside, type UsePlace } from './usePlace'

/** The 8 steps between collision cells, as findPath takes them. */
const STEPS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]

/**
 * Every collision cell a walker of `halfSize` can reach from `from` (tiles), with findPath's steps (8 ways, no corner
 * cutting): 1 in the returned mask (index `row * columns + column`). Empty when `from` itself is blocked.
 */
export function reachableCells(grid: CollisionGrid, from: Vec2, halfSize = FOOTPRINT_HALF_SIZE_TILES): Uint8Array {
  return flood(grid, [[grid.cellOf(from.x), grid.cellOf(from.y)]], halfSize).reached
}

/**
 * The first cell centre that `suits` a walker going out from `from` in every direction at once, at most `reach` tiles
 * away along either axis. `from` may be any place they stand on, however near a wall.
 */
export function nearestWalkable(
  grid: CollisionGrid,
  from: Vec2,
  reach: number,
  suits: (at: Vec2) => boolean,
  halfSize = FOOTPRINT_HALF_SIZE_TILES,
): Vec2 | undefined {
  const column = grid.cellOf(from.x)
  const row = grid.cellOf(from.y)
  const starts = [[0, 0] as const, ...STEPS].map(([dColumn, dRow]) => [column + dColumn, row + dRow] as const)
  const { found } = flood(grid, starts, halfSize, (at) => {
    if (Math.max(Math.abs(at.x - from.x), Math.abs(at.y - from.y)) > reach) return 'beyond'
    return suits(at) ? 'found' : 'on'
  })
  return found
}

/** Spreads from the cells of `starts` that fit, nearest first; `look` may stop it at a cell, or keep it from going past. */
function flood(
  grid: CollisionGrid,
  starts: readonly (readonly [column: number, row: number])[],
  halfSize: number,
  look?: (at: Vec2) => 'on' | 'beyond' | 'found',
): { reached: Uint8Array; found?: Vec2 } {
  const reached = new Uint8Array(grid.columns * grid.rows)
  const fits = (column: number, row: number): boolean =>
    !grid.isSquareBlocked(grid.cellCentre(column), grid.cellCentre(row), halfSize)
  const queue: number[] = []
  for (const [column, row] of starts) {
    if (!fits(column, row)) continue
    const id = row * grid.columns + column
    reached[id] = 1
    queue.push(id)
  }
  for (let head = 0; head < queue.length; head++) {
    const id = queue[head]!
    const column = id % grid.columns
    const row = Math.floor(id / grid.columns)
    if (look) {
      const at = { x: grid.cellCentre(column), y: grid.cellCentre(row) }
      const seen = look(at)
      if (seen === 'found') return { reached, found: at }
      if (seen === 'beyond') continue
    }
    for (const [dColumn, dRow] of STEPS) {
      const nextColumn = column + dColumn
      const nextRow = row + dRow
      const next = nextRow * grid.columns + nextColumn
      if (nextColumn < 0 || nextRow < 0 || nextColumn >= grid.columns || nextRow >= grid.rows) continue
      if (reached[next] || !fits(nextColumn, nextRow)) continue
      if (dColumn !== 0 && dRow !== 0 && (!fits(column + dColumn, row) || !fits(column, row + dRow))) continue
      reached[next] = 1
      queue.push(next)
    }
  }
  return { reached }
}

/** Whether some reached cell's centre lies within `reach` tiles of `point`. */
export function reachesNear(grid: CollisionGrid, reached: Uint8Array, point: Vec2, reach: number): boolean {
  return reachesWhere(grid, reached, point, reach, (u, v) => Math.hypot(u - point.x, v - point.y) <= reach)
}

/** Whether some reached cell is beside a place, on a side it is used from (USE_SIDES). */
export function reachesUseSide(grid: CollisionGrid, reached: Uint8Array, place: UsePlace): boolean {
  const { position, reach = PIECE_REACH_TILES } = place
  const tooFarBy = tilesFromBeside(place)
  const onSide = onUseSide(place) ?? (() => true)
  return reachesWhere(grid, reached, position, reach, (u, v) => tooFarBy(u, v) === 0 && onSide(u, v))
}

/** Whether `suits` some reached cell's centre in the square of `reach` tiles around `point`. */
function reachesWhere(
  grid: CollisionGrid,
  reached: Uint8Array,
  point: Vec2,
  reach: number,
  suits: (u: number, v: number) => boolean,
): boolean {
  const first = (tiles: number) => Math.max(0, grid.cellOf(tiles - reach))
  const lastColumn = Math.min(grid.columns - 1, grid.cellOf(point.x + reach))
  const lastRow = Math.min(grid.rows - 1, grid.cellOf(point.y + reach))
  for (let row = first(point.y); row <= lastRow; row++) {
    for (let column = first(point.x); column <= lastColumn; column++) {
      if (!reached[row * grid.columns + column]) continue
      if (suits(grid.cellCentre(column), grid.cellCentre(row))) return true
    }
  }
  return false
}
