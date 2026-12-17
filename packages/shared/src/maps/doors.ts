import { isPointInPolygon } from '../collision/polygon'
import { vec2, type Vec2 } from '../iso/vector'
import type { GameMap, MapDoor } from './GameMap'

/** The door whose area holds this ground point (tiles), if any. */
export function doorAt(map: GameMap, point: Vec2): MapDoor | undefined {
  return map.doors.find((door) => isPointInPolygon(point.x, point.y, door.area))
}

/** The middle of a door's area (the mean of its corners), where a player walks to go through it. */
export function doorCentre(door: MapDoor, out: Vec2 = vec2()): Vec2 {
  let x = 0
  let y = 0
  for (const corner of door.area) {
    x += corner.x
    y += corner.y
  }
  out.x = x / door.area.length
  out.y = y / door.area.length
  return out
}

/** How far inside its gate (tiles) a visitor appears, on the line from the gate's middle to the farm's entrance (#168). */
export const GATE_ENTRY_INSET_TILES = 0.6

/** The point `tiles` from `from` towards `to` (`to` itself when they meet). */
export function stepToward(from: Vec2, to: Vec2, tiles: number): Vec2 {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy)
  if (length <= tiles) return vec2(to.x, to.y)
  return vec2(from.x + (dx / length) * tiles, from.y + (dy / length) * tiles)
}

/**
 * Where a visitor appears on a friend's farm: just inside the gate, so they are seen walking in through it (#168 critic);
 * the entrance itself when the farm has no gate or that ground is taken.
 */
export function visitorEntry(entrance: Vec2, gate: MapDoor | undefined, isFree: (point: Vec2) => boolean): Vec2 {
  if (!gate) return vec2(entrance.x, entrance.y)
  const point = stepToward(doorCentre(gate), entrance, GATE_ENTRY_INSET_TILES)
  return isFree(point) ? point : vec2(entrance.x, entrance.y)
}
