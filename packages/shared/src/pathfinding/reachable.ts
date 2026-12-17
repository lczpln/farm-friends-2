import type { CollisionGrid } from '../collision/CollisionGrid'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import type { Vec2 } from '../iso/vector'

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
  const reached = new Uint8Array(grid.columns * grid.rows)
  const fits = (column: number, row: number): boolean =>
    !grid.isSquareBlocked(grid.cellCentre(column), grid.cellCentre(row), halfSize)
  const startColumn = grid.cellOf(from.x)
  const startRow = grid.cellOf(from.y)
  if (!fits(startColumn, startRow)) return reached
  const queue = [startRow * grid.columns + startColumn]
  reached[queue[0]!] = 1
  for (let head = 0; head < queue.length; head++) {
    const id = queue[head]!
    const column = id % grid.columns
    const row = Math.floor(id / grid.columns)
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
  return reached
}

/** Whether some reached cell's centre lies within `reach` tiles of `point`. */
export function reachesNear(grid: CollisionGrid, reached: Uint8Array, point: Vec2, reach: number): boolean {
  const first = (tiles: number) => Math.max(0, grid.cellOf(tiles - reach))
  const lastColumn = Math.min(grid.columns - 1, grid.cellOf(point.x + reach))
  const lastRow = Math.min(grid.rows - 1, grid.cellOf(point.y + reach))
  for (let row = first(point.y); row <= lastRow; row++) {
    for (let column = first(point.x); column <= lastColumn; column++) {
      if (!reached[row * grid.columns + column]) continue
      if (Math.hypot(grid.cellCentre(column) - point.x, grid.cellCentre(row) - point.y) <= reach) return true
    }
  }
  return false
}
