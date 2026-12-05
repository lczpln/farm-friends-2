import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH } from '../constants/world'
import type { Vec2 } from './vector'

/**
 * Ground (tile) space <-> world (screen, art px) space for a 2:1 iso map.
 *
 * Tile space: u grows to the screen's lower right, v to its lower left; (0, 0) is the map's top corner and
 * (u, v) = (1, 1) is the bottom corner of the first tile. World space: the top corner of the map is at (0, 0).
 * The `out` argument is written and returned so callers in the frame loop allocate nothing.
 */
export function tileToWorld(u: number, v: number, out: Vec2): Vec2 {
  out.x = (u - v) * TILE_HALF_WIDTH
  out.y = (u + v) * TILE_HALF_HEIGHT
  return out
}

export function worldToTile(x: number, y: number, out: Vec2): Vec2 {
  const alongU = x / TILE_HALF_WIDTH
  const alongV = y / TILE_HALF_HEIGHT
  out.x = (alongV + alongU) / 2
  out.y = (alongV - alongU) / 2
  return out
}

/**
 * Turns a direction on the screen (e.g. keyboard "up") into a unit direction on the ground.
 * Returns the zero vector for a zero input.
 */
export function screenDirectionToTile(screenX: number, screenY: number, out: Vec2): Vec2 {
  worldToTile(screenX, screenY, out)
  const length = Math.hypot(out.x, out.y)
  if (length === 0) {
    out.x = 0
    out.y = 0
    return out
  }
  out.x /= length
  out.y /= length
  return out
}
