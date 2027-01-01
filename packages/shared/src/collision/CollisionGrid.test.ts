import { describe, expect, it } from 'vitest'
import { vec2 } from '../iso/vector'
import { moveWithCollision } from '../movement/moveWithCollision'
import { CollisionGrid } from './CollisionGrid'

const square = (u0: number, v0: number, u1: number, v1: number) => [
  vec2(u0, v0),
  vec2(u1, v0),
  vec2(u1, v1),
  vec2(u0, v1),
]

describe('CollisionGrid', () => {
  it('blocks the area of a polygon and nothing else', () => {
    const grid = new CollisionGrid(10, 10)
    grid.blockPolygon(square(2, 2, 4, 4))
    expect(grid.isBlockedAt(3, 3)).toBe(true)
    expect(grid.isBlockedAt(1.9, 3)).toBe(false)
    expect(grid.isBlockedAt(4.1, 3)).toBe(false)
  })

  it('treats everything outside the map as blocked', () => {
    const grid = new CollisionGrid(4, 4)
    expect(grid.isBlockedAt(-0.1, 1)).toBe(true)
    expect(grid.isBlockedAt(1, 4.01)).toBe(true)
  })

  it('detects a footprint overlapping a wall', () => {
    const grid = new CollisionGrid(10, 10)
    grid.blockPolygon(square(5, 0, 6, 10))
    expect(grid.isSquareBlocked(4.7, 5, 0.2)).toBe(false)
    expect(grid.isSquareBlocked(4.9, 5, 0.2)).toBe(true)
  })
})

describe('moveWithCollision', () => {
  it('moves freely on open ground', () => {
    const grid = new CollisionGrid(10, 10)
    const position = moveWithCollision(grid, vec2(2, 2), 1, 0.5, 0.2)
    expect(position.x).toBeCloseTo(3)
    expect(position.y).toBeCloseTo(2.5)
  })

  it('stops at a wall without tunnelling through it, even on a long step', () => {
    const grid = new CollisionGrid(10, 10)
    grid.blockPolygon(square(5, 0, 5.5, 10))
    const position = moveWithCollision(grid, vec2(3, 5), 4, 0, 0.2)
    expect(position.x).toBeLessThan(5)
    expect(position.x).toBeGreaterThan(4.5)
  })

  it('stops at a wall thinner than a collision cell that lies between cell centres, like a fence run', () => {
    const grid = new CollisionGrid(10, 10)
    // Cell centres sit at 4.875 and 5.125: this wall covers neither.
    grid.blockPolygon(square(4.89, 0, 5.11, 10))
    const position = moveWithCollision(grid, vec2(4, 5), 2, 0, 0.2)
    expect(position.x).toBeLessThan(4.89)
  })

  it('slides along a wall when moving diagonally into it', () => {
    const grid = new CollisionGrid(10, 10)
    grid.blockPolygon(square(5, 0, 6, 10))
    const position = moveWithCollision(grid, vec2(4.7, 5), 0.5, 0.5, 0.2)
    expect(position.x).toBeCloseTo(4.7)
    expect(position.y).toBeCloseTo(5.5)
  })
})

describe('blockedSquares', () => {
  it('says of every cell what isSquareBlocked says of its centre, up to the edges of the map', () => {
    const grid = new CollisionGrid(6, 5)
    grid.blockPolygon(square(0, 0, 0.3, 0.3))
    grid.blockPolygon(square(2.1, 1.1, 3.4, 1.2))
    grid.blockPolygon(square(5.6, 4.6, 6, 5))
    for (const halfSize of [0.05, 0.18, 0.4]) {
      const mask = grid.blockedSquares(halfSize)
      const expected = mask.map((_, cell) => {
        const u = grid.cellCentre(cell % grid.columns)
        const v = grid.cellCentre(Math.floor(cell / grid.columns))
        return grid.isSquareBlocked(u, v, halfSize) ? 1 : 0
      })
      expect(mask).toEqual(expected)
    }
  })
})
