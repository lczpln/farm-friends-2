import {
  closestInZone,
  FOOTPRINT_HALF_SIZE_TILES,
  isNearWater,
  vec2,
  ZONE_KIND,
  type GameMap,
  type Vec2,
} from '@ff2/shared'
import { BOBBER, FISHING_STAND_RINGS_TILES, FISHING_STAND_TRIES } from '../constants/fishing'

/** Whether a map has water to fish in. */
export const hasWater = (map: GameMap): boolean => map.zones.some((zone) => zone.kind === ZONE_KIND.water)

/**
 * Where the farmer stands to fish at a point of the water (tiles): on the bank, within casting reach, on the side
 * they come from; rings further out and the next free spots around when that one is blocked or in the water.
 * Undefined when no free spot on the bank reaches the water.
 */
export function fishingStand(map: GameMap, water: Vec2, from: Vec2): Vec2 | undefined {
  const start = Math.atan2(from.y - water.y, from.x - water.x)
  const step = (2 * Math.PI) / FISHING_STAND_TRIES
  for (const radius of FISHING_STAND_RINGS_TILES) {
    for (let i = 0; i < FISHING_STAND_TRIES; i++) {
      // Alternate sides: 0, +1, -1, +2, -2... steps from the farmer's side.
      const turn = Math.ceil(i / 2) * (i % 2 === 0 ? -1 : 1)
      const angle = start + turn * step
      const spot = vec2(water.x + Math.cos(angle) * radius, water.y + Math.sin(angle) * radius)
      if (map.collision.isSquareBlocked(spot.x, spot.y, FOOTPRINT_HALF_SIZE_TILES)) continue
      if (isNearWater(map, spot)) return spot
    }
  }
  return undefined
}

/**
 * Where the bobber lands when casting from `farmer` (tiles): past the water's nearest edge, a little into the water
 * along the cast; at the edge itself when that would leave the water. Undefined with no water on the map.
 */
export function bobberSpot(map: GameMap, farmer: Vec2): Vec2 | undefined {
  const edge = vec2()
  const distance = closestInZone(map, ZONE_KIND.water, farmer, edge)
  if (!Number.isFinite(distance)) return undefined
  const length = Math.max(distance, Number.EPSILON)
  const into = vec2(
    edge.x + ((edge.x - farmer.x) / length) * BOBBER.intoWaterTiles,
    edge.y + ((edge.y - farmer.y) / length) * BOBBER.intoWaterTiles,
  )
  return closestInZone(map, ZONE_KIND.water, into, vec2()) === 0 ? into : edge
}
