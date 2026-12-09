import { CollisionGrid, vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { FISHING_STAND_TILES } from '../constants/fishing'
import { fishingStand } from './fishingStand'

describe('fishing stand', () => {
  const pond = vec2(10, 10)

  it('stands on the rim on the side the farmer comes from', () => {
    const spot = fishingStand(pond, vec2(16, 10), new CollisionGrid(20, 20))!
    expect(spot.x).toBeCloseTo(10 + FISHING_STAND_TILES)
    expect(spot.y).toBeCloseTo(10)
  })

  it('goes round the pond when that side is blocked', () => {
    const grid = new CollisionGrid(20, 20)
    grid.blockPolygon([vec2(11, 9), vec2(13, 9), vec2(13, 11), vec2(11, 11)])
    const spot = fishingStand(pond, vec2(16, 10), grid)!
    expect(Math.hypot(spot.x - pond.x, spot.y - pond.y)).toBeCloseTo(FISHING_STAND_TILES)
    expect(grid.isSquareBlocked(spot.x, spot.y, 0.1)).toBe(false)
  })
})
