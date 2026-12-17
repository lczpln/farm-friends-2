import { vec2, type Vec2 } from '@ff2/shared'

/**
 * Where the farmer stops to use something at `at`: `distance` tiles from it on the farmer's side, or where they
 * stand when already that close (tiles).
 */
export function standBeside(at: Vec2, from: Vec2, distance: number): Vec2 {
  const away = Math.hypot(from.x - at.x, from.y - at.y)
  if (away <= distance) return vec2(from.x, from.y)
  const share = distance / away
  return vec2(at.x + (from.x - at.x) * share, at.y + (from.y - at.y) * share)
}
