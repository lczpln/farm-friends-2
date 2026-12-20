import type { Vec2 } from '../iso/vector'
import { doorCentre } from './doors'
import type { GameMap, MapDoor } from './GameMap'
import { isPointInPolygon } from '../collision/polygon'
import { vec2 } from '../iso/vector'
import { isMapId, type MapId } from './mapIds'

/** How far from a door's middle (tiles) a player may stand and still go through it. */
export const DOOR_REACH_TILES = 1.5

export const KNOCK_COOLDOWN_MS = 10_000

export function withinDoorReach(door:MapDoor,at:Vec2): boolean {
 const centre = doorCentre(door, vec2())
 return isPointInPolygon(at.x,at.y,door.area) || Math.hypot(at.x-centre.x,at.y-centre.y)<=DOOR_REACH_TILES
}

export type TravelRefusal = 'no-door' | 'too-far' | 'no-target' | 'private'

/** Where a door puts the player: the target map and the spawn there. */
export interface TravelTarget {
  door: MapDoor
  mapId: MapId
  position: Vec2
}

/**
 * Whether a player standing at `at` on `from` may go through the door named `doorName`, and where they land.
 * `targetSpawn` reads a spawn of the target map (the server has every map).
 */
export function checkTravel(
  from: GameMap,
  doorName: string,
  at: Vec2,
  targetSpawn: (mapId: MapId, spawn: string) => Vec2 | undefined,
  owner = false,
): TravelTarget | TravelRefusal {
  const door = from.doors.find((d) => d.name === doorName)
  if (!door) return 'no-door'
  if (door.private && !owner) return 'private'
  if (!withinDoorReach(door,at)) return 'too-far'
  if (!isMapId(door.targetMap)) return 'no-target'
  const position = targetSpawn(door.targetMap, door.targetSpawn)
  if (!position) return 'no-target'
  return { door, mapId: door.targetMap, position: vec2(position.x, position.y) }
}
