import { describe, expect, it } from 'vitest'
import { CollisionGrid } from '../collision/CollisionGrid'
import { vec2 } from '../iso/vector'
import { moveWithCollision } from '../movement/moveWithCollision'
import { findPath, isLineClear } from './findPath'

const HALF_SIZE = 0.2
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
})
