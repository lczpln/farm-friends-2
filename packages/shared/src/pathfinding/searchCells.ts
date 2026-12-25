import type { CollisionGrid } from '../collision/CollisionGrid'
import { PATHFINDING_MAX_EXPANDED_CELLS } from '../constants/movement'
import type { Vec2 } from '../iso/vector'
import { MinHeap } from './MinHeap'

const NEIGHBOURS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
]

export type FitsAt = (column: number, row: number) => boolean

/** Where a search may end, all costs in cells walked. */
export interface SearchGoal {
  /** The least a walk from here can still cost, its end's cost included. */
  estimate: (column: number, row: number) => number
  /** What ending here costs on top of the walk (0 at the best places); undefined where it may not end. */
  endCost: (column: number, row: number) => number | undefined
}

/**
 * The cheapest walk over the collision cells from `from` (tiles) to one of the goal's ends: the cells after the first
 * (empty when the walk ends where it starts), or undefined when no end can be reached.
 */
export function searchCells(
  grid: CollisionGrid,
  from: Vec2,
  fits: FitsAt,
  { estimate, endCost }: SearchGoal,
): number[] | undefined {
  const cellCount = grid.columns * grid.rows
  const costSoFar = new Float64Array(cellCount).fill(Infinity)
  const total = new Float64Array(cellCount).fill(Infinity)
  const cameFrom = new Int32Array(cellCount).fill(-1)
  const closed = new Uint8Array(cellCount)
  const open = new MinHeap((id) => total[id]!)

  const startColumn = grid.cellOf(from.x)
  const startRow = grid.cellOf(from.y)
  const startId = startRow * grid.columns + startColumn
  costSoFar[startId] = 0
  total[startId] = estimate(startColumn, startRow)
  open.push(startId)

  let best: number | undefined
  let bestCost = Infinity
  let expanded = 0
  while (open.size > 0 && expanded < PATHFINDING_MAX_EXPANDED_CELLS) {
    const current = open.pop()!
    if (closed[current]) continue
    if (total[current]! >= bestCost) break
    closed[current] = 1
    expanded++
    const column = current % grid.columns
    const row = Math.floor(current / grid.columns)
    const end = costSoFar[current]! + (endCost(column, row) ?? Infinity)
    if (end < bestCost) {
      best = current
      bestCost = end
      if (end <= total[current]!) break
    }
    for (const [dColumn, dRow, stepCost] of NEIGHBOURS) {
      const nextColumn = column + dColumn
      const nextRow = row + dRow
      if (!fits(nextColumn, nextRow)) continue
      // No corner cutting: a diagonal step needs both orthogonal neighbours free.
      if (dColumn !== 0 && dRow !== 0 && (!fits(column + dColumn, row) || !fits(column, row + dRow))) continue
      const next = nextRow * grid.columns + nextColumn
      const cost = costSoFar[current]! + stepCost
      if (cost >= costSoFar[next]!) continue
      costSoFar[next] = cost
      total[next] = cost + estimate(nextColumn, nextRow)
      cameFrom[next] = current
      open.push(next)
    }
  }
  return best === undefined ? undefined : walkBack(cameFrom, best)
}

/** The shortest walk between two cells this far apart with 8-way steps and nothing in the way. */
export function octileCells(columns: number, rows: number): number {
  const dx = Math.abs(columns)
  const dy = Math.abs(rows)
  return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)
}

function walkBack(cameFrom: Int32Array, goalId: number): number[] {
  const ids: number[] = []
  for (let id = goalId; id !== -1; id = cameFrom[id]!) ids.push(id)
  ids.reverse()
  return ids.slice(1)
}
