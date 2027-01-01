import { describe, expect, it } from 'vitest'
import { CollisionGrid } from '../collision/CollisionGrid'
import { vec2 } from '../iso/vector'
import { reachableCells } from './reachable'

/** The ground of a block three tiles wide, from its back corner. */
const square = (u: number, v: number) => [vec2(u, v), vec2(u + 3, v), vec2(u + 3, v + 3), vec2(u, v + 3)]

/** A 6 x 6 map with two blocks whose corners touch in its middle. */
function crossedMap(): CollisionGrid {
  const grid = new CollisionGrid(6, 6)
  grid.blockPolygon(square(3, 0))
  grid.blockPolygon(square(0, 3))
  return grid
}

describe('reachableCells', () => {
  const at = (grid: CollisionGrid, u: number, v: number) => grid.cellOf(v) * grid.columns + grid.cellOf(u)

  it('fills the ground it starts on and never slips between two corners that touch', () => {
    const grid = crossedMap()
    const reached = reachableCells(grid, vec2(0.5, 0.5))
    expect(reached[at(grid, 2.5, 2.5)]).toBe(1)
    expect(reached[at(grid, 3.5, 3.5)]).toBe(0)
  })

  it('goes round a corner with room to pass', () => {
    const grid = new CollisionGrid(6, 6)
    grid.blockPolygon(square(3, 0))
    const reached = reachableCells(grid, vec2(0.5, 0.5))
    expect(reached[at(grid, 5.5, 5.5)]).toBe(1)
    expect(reached[at(grid, 4.5, 1.5)]).toBe(0)
  })

  it('reaches nothing from blocked ground', () => {
    expect(reachableCells(crossedMap(), vec2(4.5, 1.5)).includes(1)).toBe(false)
  })
})
