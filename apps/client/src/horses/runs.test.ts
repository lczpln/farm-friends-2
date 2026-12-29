import { CollisionGrid } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { RUN_OFF, RUN_UP } from '../constants/horses'
import { firstStretch, horseRun, lengthOf, seenStretch } from './runs'

const start = { x: 2.5, y: 2.5 }
const end = { x: 58.5, y: 2.5 }
const wholeWay = () => horseRun(new CollisionGrid(60, 8), start, end)!

describe('a horse that comes running (#888)', () => {
  it('is seen from where it comes into view up to its place', () => {
    const run = seenStretch(wholeWay(), ({ x }) => x > 50)
    expect(run.start.x).toBeLessThanOrEqual(50)
    expect(run.start.x).toBeGreaterThan(50 - 2 * RUN_UP.lookEvery)
    expect(run.way.at(-1)).toEqual(end)
  })

  it('never keeps whoever called waiting for the whole of a long way', () => {
    expect(lengthOf(seenStretch(wholeWay(), () => true))).toBeLessThanOrEqual(RUN_UP.maxTiles)
  })

  it('starts where it stands when that is near', () => {
    const near = horseRun(new CollisionGrid(60, 8), start, { x: 6.5, y: 2.5 })!
    expect(seenStretch(near, () => true)).toEqual(near)
  })

  it('has no way across a wall', () => {
    const grid = new CollisionGrid(60, 8)
    grid.blockPolygon([
      { x: 20, y: 0 },
      { x: 21, y: 0 },
      { x: 21, y: 8 },
      { x: 20, y: 8 },
    ])
    expect(horseRun(grid, start, end)).toBeUndefined()
  })

  it('that goes away is gone after a few steps', () => {
    expect(lengthOf(firstStretch(wholeWay()))).toBeCloseTo(RUN_OFF.tiles)
  })
})
