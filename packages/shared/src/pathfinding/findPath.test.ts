import { describe, expect, it } from 'vitest'
import { CollisionGrid } from '../collision/CollisionGrid'
import {
  FOOTPRINT_HALF_SIZE_TILES,
  PATH_ARRIVAL_DISTANCE_TILES,
  WALK_SPEED_TILES_PER_SECOND,
} from '../constants/movement'
import { vec2, type Vec2 } from '../iso/vector'
import { moveWithCollision } from '../movement/moveWithCollision'
import { findPath, isLineClear } from './findPath'

const HALF_SIZE = 0.2
const FRAMES_PER_SECOND = 60
const START_SPACING = 0.13
const square = (u0: number, v0: number, u1: number, v1: number) => [
  vec2(u0, v0),
  vec2(u1, v0),
  vec2(u1, v1),
  vec2(u0, v1),
]

/** Walks a path with the real movement code and returns where the footprint ends. */
function walk(grid: CollisionGrid, from: { x: number; y: number }, path: { x: number; y: number }[]) {
  const position = vec2(from.x, from.y)
  for (const waypoint of path) {
    expect(isLineClear(grid, position, waypoint, HALF_SIZE)).toBe(true)
    moveWithCollision(grid, position, waypoint.x - position.x, waypoint.y - position.y, HALF_SIZE)
  }
  return position
}

/** Walks a path a frame at a time, as the farmer does: it turns near each waypoint and stops where it snags. */
function walkByFrames(grid: CollisionGrid, from: Vec2, path: Vec2[], step: number): Vec2 {
  const position = vec2(from.x, from.y)
  for (const waypoint of path) {
    for (;;) {
      const du = waypoint.x - position.x
      const dv = waypoint.y - position.y
      const left = Math.hypot(du, dv)
      if (left <= PATH_ARRIVAL_DISTANCE_TILES) break
      const travel = Math.min(step, left)
      const before = vec2(position.x, position.y)
      moveWithCollision(grid, position, (du / left) * travel, (dv / left) * travel)
      if (Math.hypot(position.x - before.x, position.y - before.y) < travel / 10) return position
    }
  }
  return position
}

describe('findPath', () => {
  it('goes straight when the line is clear', () => {
    const grid = new CollisionGrid(10, 10)
    expect(findPath(grid, vec2(1, 1), vec2(8, 8), HALF_SIZE)).toEqual([{ x: 8, y: 8 }])
  })

  it('walks around a wall and reaches the goal', () => {
    const grid = new CollisionGrid(12, 12)
    grid.blockPolygon(square(5, 0, 6, 9))
    const from = vec2(2, 2)
    const goal = vec2(9, 2)
    const path = findPath(grid, from, goal, HALF_SIZE)
    expect(path.length).toBeGreaterThan(1)
    const end = walk(grid, from, path)
    expect(end.x).toBeCloseTo(goal.x)
    expect(end.y).toBeCloseTo(goal.y)
  })

  it('stops at the nearest free spot when the goal is inside a building', () => {
    const grid = new CollisionGrid(12, 12)
    grid.blockPolygon(square(5, 5, 8, 8))
    const path = findPath(grid, vec2(1, 1), vec2(6.5, 6.5), HALF_SIZE)
    const end = path.at(-1)!
    expect(grid.isSquareBlocked(end.x, end.y, HALF_SIZE)).toBe(false)
    expect(Math.hypot(end.x - 6.5, end.y - 6.5)).toBeLessThan(3)
  })

  it('returns no path when the goal is walled off', () => {
    const grid = new CollisionGrid(12, 12)
    grid.blockPolygon(square(6, 0, 7, 12))
    expect(findPath(grid, vec2(2, 2), vec2(10, 2), HALF_SIZE)).toEqual([])
  })

  it('goes round a well from anywhere without a walker snagging on its corners', () => {
    const grid = new CollisionGrid(16, 16)
    grid.blockPolygon(square(7.37, 7.39, 8.8, 8.8))
    const goal = vec2(6.8, 8.1)
    const step = WALK_SPEED_TILES_PER_SECOND / FRAMES_PER_SECOND
    const snagged: string[] = []
    for (let u = 5; u <= 12; u += START_SPACING) {
      for (let v = 5; v <= 12; v += START_SPACING) {
        if (grid.isSquareBlocked(u, v, FOOTPRINT_HALF_SIZE_TILES)) continue
        const end = walkByFrames(grid, vec2(u, v), findPath(grid, vec2(u, v), goal), step)
        if (Math.hypot(end.x - goal.x, end.y - goal.y) > PATH_ARRIVAL_DISTANCE_TILES) snagged.push(`${u}, ${v}`)
      }
    }
    expect(snagged).toEqual([])
  })
})

describe('isLineClear', () => {
  it('sees a corner the line only clips', () => {
    const grid = new CollisionGrid(4, 4)
    grid.blockPolygon(square(2, 2, 2.25, 2.25))
    // The footprint's corner passes 0.01 tiles inside the cell's.
    const inside = 2 - HALF_SIZE + 0.01
    expect(isLineClear(grid, vec2(inside - 1, inside + 1), vec2(inside + 1, inside - 1), HALF_SIZE)).toBe(false)
    const outside = 2 - HALF_SIZE - 0.01
    expect(isLineClear(grid, vec2(outside - 1, outside + 1), vec2(outside + 1, outside - 1), HALF_SIZE)).toBe(true)
  })
})
