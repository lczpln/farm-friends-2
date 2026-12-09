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
