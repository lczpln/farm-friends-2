import { describe, expect, it } from 'vitest'
import { CollisionGrid } from '../collision/CollisionGrid'
import { closestPointOfPolygon } from '../collision/polygon'
import { STAND_BESIDE_GAP_TILES } from '../constants/movement'
import { vec2, type Vec2 } from '../iso/vector'
import { findPathBeside } from './findPathBeside'

const square = (u0: number, v0: number, u1: number, v1: number) => [
  vec2(u0, v0),
  vec2(u1, v0),
  vec2(u1, v1),
  vec2(u0, v1),
]
/** A chest in the open, its foot near its front corner as the art's are. */
const chest = { position: vec2(8.4, 8.4), footprint: square(7.5, 7.5, 8.5, 8.5) }

function chestGrid(): CollisionGrid {
  const grid = new CollisionGrid(16, 16)
  grid.blockPolygon(chest.footprint)
  return grid
}

describe('findPathBeside', () => {
  it.each([
    ['behind', vec2(4, 4)],
    ['in front', vec2(12, 12)],
    ['left', vec2(4, 12)],
    ['right', vec2(12, 4)],
  ])('comes up to the side the farmer is on: %s', (_side, from: Vec2) => {
    const end = findPathBeside(chestGrid(), from, chest)!.at(-1)!
    expect(Math.sign(end.x - 8)).toBe(Math.sign(from.x - 8))
    expect(Math.sign(end.y - 8)).toBe(Math.sign(from.y - 8))
    expect(closestPointOfPolygon(end.x, end.y, chest.footprint, vec2())).toBeLessThanOrEqual(STAND_BESIDE_GAP_TILES)
  })

  it('takes the side that is the shortest walk, not the nearest as the crow flies', () => {
    const grid = chestGrid()
    // A long fence behind the chest: from behind it, the way in is at its right end.
    grid.blockPolygon(square(0, 6, 9.5, 6.5))
    const end = findPathBeside(grid, vec2(7, 5), chest)!.at(-1)!
    expect(end.x).toBeGreaterThan(8.5)
  })

  it('stays put when already beside it', () => {
    expect(findPathBeside(chestGrid(), vec2(7, 7.2), chest)).toEqual([])
  })

  it('stops at a counter in reach of who is behind it, rather than going round', () => {
    const grid = new CollisionGrid(16, 16)
    grid.blockPolygon(square(4, 8, 12, 9))
    const keeper = { position: vec2(8, 7.6), gap: 1 }
    const end = findPathBeside(grid, vec2(8, 13), keeper)!.at(-1)!
    expect(end.y).toBeGreaterThan(9)
    expect(Math.hypot(end.x - 8, end.y - 7.6)).toBeLessThan(2.5)
  })

  describe('a board read only from its front (USE_SIDES)', () => {
    /** The village's board, its papers facing down-left: a thin plank along u. */
    const board = { position: vec2(8, 8), footprint: square(7.3, 7.95, 8.7, 8.05), piece: 'mural' }
    const boardGrid = () => {
      const grid = new CollisionGrid(16, 16)
      grid.blockPolygon(board.footprint)
      return grid
    }

    it.each([
      ['behind', vec2(8, 4)],
      ['beside its back, near enough for anything else', vec2(8, 7.4)],
      ['beside it', vec2(4, 8)],
    ])('is walked round to from %s', (_where, from) => {
      const end = findPathBeside(boardGrid(), from, board)!.at(-1)!
      expect(end.y).toBeGreaterThan(8.05)
      expect(Math.abs(end.x - 8)).toBeLessThan(0.5)
    })

    it('needs no step when already before it', () => {
      expect(findPathBeside(boardGrid(), vec2(8.3, 8.6), board)).toEqual([])
    })

    it('is used from the nearest side while its front is shut', () => {
      const grid = boardGrid()
      grid.blockPolygon(square(5, 8.05, 11, 11))
      const end = findPathBeside(grid, vec2(8, 4), board)!.at(-1)!
      expect(end.y).toBeLessThan(7.95)
    })
  })

  it('goes to the very spot a thing is used from, though he stands right beside it', () => {
    const stall = { ...chest, spot: vec2(8.1, 9.6) }
    expect(findPathBeside(chestGrid(), vec2(7, 7.2), stall)!.at(-1)).toEqual(stall.spot)
    expect(findPathBeside(chestGrid(), vec2(8, 9.55), stall)).toEqual([])
  })

  it('has no path to what is walled off out of reach', () => {
    const grid = chestGrid()
    grid.blockPolygon(square(0, 3, 16, 4))
    expect(findPathBeside(grid, vec2(8, 1), chest)).toBeUndefined()
    expect(findPathBeside(grid, vec2(8, 1), { ...chest, spot: vec2(8, 10) })).toBeUndefined()
  })
})
