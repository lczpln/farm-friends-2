import { CollisionGrid, vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { PathWalker } from './PathWalker'

describe('PathWalker', () => {
  it('walks through every waypoint at the given speed and stops at the end', () => {
    const grid = new CollisionGrid(10, 10)
    const walker = new PathWalker()
    const position = vec2(1, 1)
    const moved = vec2()
    walker.follow([vec2(3, 1), vec2(3, 3)])
    expect(walker.step(grid, position, 1, moved)).toBe(true)
    expect(position.x).toBeCloseTo(2)
    expect(moved.x).toBeCloseTo(1)
    walker.step(grid, position, 2, moved)
    expect(position.x).toBeCloseTo(3)
    expect(position.y).toBeCloseTo(2)
    expect(walker.step(grid, position, 5, moved)).toBe(false)
    expect(position.y).toBeCloseTo(3)
  })

  it('tells how much of the way is left, round its corners', () => {
    const walker = new PathWalker()
    const position = vec2(1, 1)
    expect(walker.leftFrom(position)).toBe(0)
    walker.follow([vec2(3, 1), vec2(3, 4)])
    expect(walker.leftFrom(position)).toBeCloseTo(5)
    walker.step(new CollisionGrid(10, 10), position, 3, vec2())
    expect(walker.leftFrom(position)).toBeCloseTo(2)
  })

  it('drops the path when something blocks it', () => {
    const grid = new CollisionGrid(10, 10)
    grid.blockPolygon([vec2(2, 0), vec2(3, 0), vec2(3, 10), vec2(2, 10)])
    const walker = new PathWalker()
    const position = vec2(1, 5)
    walker.follow([vec2(5, 5)])
    for (let i = 0; i < 10 && walker.isWalking; i++) walker.step(grid, position, 0.5, vec2())
    expect(walker.isWalking).toBe(false)
    expect(position.x).toBeLessThan(2)
  })
})
