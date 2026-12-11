import { CollisionGrid, vec2, ZONE_KIND, isNearWater, type GameMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { BOBBER } from '../constants/fishing'
import { bobberSpot, fishingStand } from './fishingStand'

/** A 20x20 map with a stream two cells wide down columns 9 and 10 (blocked, a water zone). */
function streamMap(): GameMap {
  const collision = new CollisionGrid(20, 20)
  const area = [vec2(9, 0), vec2(11, 0), vec2(11, 20), vec2(9, 20)]
  collision.blockPolygon(area)
  return {
    widthTiles: 20,
    heightTiles: 20,
    collision,
    blockers: [],
    pieces: [],
    spawns: new Map(),
    zones: [{ name: 'riacho', kind: ZONE_KIND.water, area }],
    doors: [],
  }
}

describe('fishing stand', () => {
  const map = streamMap()

  it('stands on the bank on the side the farmer comes from, within casting reach', () => {
    const spot = fishingStand(map, vec2(10, 10), vec2(16, 10))!
    expect(spot.x).toBeGreaterThan(11)
    expect(isNearWater(map, spot)).toBe(true)
    expect(map.collision.isSquareBlocked(spot.x, spot.y, 0.1)).toBe(false)
  })

  it('goes round when that side is blocked', () => {
    const blocked = streamMap()
    blocked.collision.blockPolygon([vec2(11, 0), vec2(14, 0), vec2(14, 20), vec2(11, 20)])
    const spot = fishingStand(blocked, vec2(10, 10), vec2(16, 10))
    expect(spot).toBeDefined()
    expect(spot!.x).toBeLessThan(9)
  })

  it('lands the bobber past the water edge along the cast, and nowhere on a dry farm', () => {
    const bobber = bobberSpot(map, vec2(12, 10))!
    expect(bobber.x).toBeCloseTo(11 - BOBBER.intoWaterTiles)
    expect(bobber.y).toBeCloseTo(10)
    expect(bobberSpot({ ...map, zones: [] }, vec2(12, 10))).toBeUndefined()
  })
})
