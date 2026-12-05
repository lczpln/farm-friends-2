import type { CollisionGrid } from '../collision/CollisionGrid'
import { FOOTPRINT_HALF_SIZE_TILES, PATHFINDING_MAX_EXPANDED_CELLS } from '../constants/movement'
import { vec2, type Vec2 } from '../iso/vector'
import { MinHeap } from './MinHeap'

/** How far around a blocked target (in collision cells) to look for the nearest spot the footprint fits. */
const NEAREST_FREE_SEARCH_RADIUS_CELLS = 12
/** Step of the straight-line clearance test used to smooth paths, in tiles. */
const LINE_SAMPLE_STEP_TILES = 0.1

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
  const fits = (column: number, row: number): boolean =>
    !grid.isSquareBlocked(grid.cellCentre(column), grid.cellCentre(row), halfSize)

  const startColumn = grid.cellOf(from.x)
  const startRow = grid.cellOf(from.y)
  const goal = nearestFreeCell(grid.cellOf(to.x), grid.cellOf(to.y), fits)
  if (!goal) return []
  const goalTarget = goal.column === grid.cellOf(to.x) && goal.row === grid.cellOf(to.y)
  const goalPoint = goalTarget ? vec2(to.x, to.y) : vec2(grid.cellCentre(goal.column), grid.cellCentre(goal.row))

  if (isLineClear(grid, from, goalPoint, halfSize)) return [goalPoint]

  const cellPath = searchCells(grid, startColumn, startRow, goal.column, goal.row, fits)
  if (cellPath.length === 0) return []
  const points = cellPath.map((id) =>
    vec2(grid.cellCentre(id % grid.columns), grid.cellCentre(Math.floor(id / grid.columns))),
  )
  points[points.length - 1] = goalPoint
  return smoothPath(grid, from, points, halfSize)
}

function searchCells(
  grid: CollisionGrid,
  startColumn: number,
  startRow: number,
  goalColumn: number,
  goalRow: number,
  fits: (column: number, row: number) => boolean,
): number[] {
  const cellCount = grid.columns * grid.rows
  const costSoFar = new Float64Array(cellCount).fill(Infinity)
  const estimate = new Float64Array(cellCount).fill(Infinity)
  const cameFrom = new Int32Array(cellCount).fill(-1)
  const closed = new Uint8Array(cellCount)
  const open = new MinHeap((id) => estimate[id]!)
  const heuristic = (column: number, row: number): number => {
    const dx = Math.abs(column - goalColumn)
    const dy = Math.abs(row - goalRow)
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)
  }

  const startId = startRow * grid.columns + startColumn
  const goalId = goalRow * grid.columns + goalColumn
  costSoFar[startId] = 0
  estimate[startId] = heuristic(startColumn, startRow)
  open.push(startId)

  let expanded = 0
  while (open.size > 0 && expanded < PATHFINDING_MAX_EXPANDED_CELLS) {
    const current = open.pop()!
    if (current === goalId) return walkBack(cameFrom, goalId)
    if (closed[current]) continue
    closed[current] = 1
    expanded++
    const column = current % grid.columns
    const row = Math.floor(current / grid.columns)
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
      estimate[next] = cost + heuristic(nextColumn, nextRow)
      cameFrom[next] = current
      open.push(next)
    }
  }
  return []
}

function walkBack(cameFrom: Int32Array, goalId: number): number[] {
  const ids: number[] = []
  for (let id = goalId; id !== -1; id = cameFrom[id]!) ids.push(id)
  ids.reverse()
  return ids.slice(1)
}

function nearestFreeCell(
  column: number,
  row: number,
  fits: (column: number, row: number) => boolean,
): { column: number; row: number } | undefined {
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
function smoothPath(grid: CollisionGrid, from: Vec2, points: Vec2[], halfSize: number): Vec2[] {
  const smoothed: Vec2[] = []
  let anchor = from
  let index = 0
  while (index < points.length) {
    let furthest = index
    for (let candidate = points.length - 1; candidate > index; candidate--) {
      if (isLineClear(grid, anchor, points[candidate]!, halfSize)) {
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

/** Whether the footprint can slide in a straight line from `a` to `b`. */
export function isLineClear(
  grid: CollisionGrid,
  a: Vec2,
  b: Vec2,
  halfSize: number = FOOTPRINT_HALF_SIZE_TILES,
): boolean {
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const samples = Math.max(1, Math.ceil(length / LINE_SAMPLE_STEP_TILES))
  for (let i = 1; i <= samples; i++) {
    const t = i / samples
    if (grid.isSquareBlocked(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, halfSize)) return false
  }
  return true
}
