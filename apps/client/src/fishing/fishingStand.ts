import { FOOTPRINT_HALF_SIZE_TILES, vec2, type CollisionGrid, type Vec2 } from '@ff2/shared'
import { FISHING_STAND_TILES, FISHING_STAND_TRIES } from '../constants/fishing'

/**
 * Where the farmer stands to cast: on the pond's rim, FISHING_STAND_TILES from its centre, on the side they come
 * from; if that spot is blocked, the next free one around the pond. Undefined when the whole rim is blocked.
 */
export function fishingStand(pond: Vec2, from: Vec2, collision: CollisionGrid): Vec2 | undefined {
  const start = Math.atan2(from.y - pond.y, from.x - pond.x)
  const step = (2 * Math.PI) / FISHING_STAND_TRIES
  for (let i = 0; i < FISHING_STAND_TRIES; i++) {
    // Alternate sides: 0, +1, -1, +2, -2... steps from the farmer's side.
    const turn = Math.ceil(i / 2) * (i % 2 === 0 ? -1 : 1)
    const angle = start + turn * step
    const spot = vec2(pond.x + Math.cos(angle) * FISHING_STAND_TILES, pond.y + Math.sin(angle) * FISHING_STAND_TILES)
    if (!collision.isSquareBlocked(spot.x, spot.y, FOOTPRINT_HALF_SIZE_TILES)) return spot
  }
  return undefined
}
