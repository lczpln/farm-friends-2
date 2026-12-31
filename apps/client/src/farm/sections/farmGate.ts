import {
  DEFAULT_SPAWN,
  FOOTPRINT_HALF_SIZE_TILES,
  MAP_SPAWN,
  visitorEntry,
  type GameMap,
  type MapDoor,
  type Vec2,
} from '@ff2/shared'

/** The farm's own gate, which leads to the trail, is its first door. */
export const gateDoorOf = (map: GameMap): MapDoor | undefined => map.doors[0]

/** The farm's entrance, where a farmer back from the village appears (a map without it: its start). */
export const farmEntrance = (map: GameMap): Vec2 =>
  map.spawns.get(MAP_SPAWN.farmFromVillage) ?? map.spawns.get(DEFAULT_SPAWN)!

/** Where a visitor appears, as the server seats them: just inside the gate, on the way to the entrance (#168). */
export const visitorStart = (map: GameMap): Vec2 =>
  visitorEntry(
    farmEntrance(map),
    gateDoorOf(map),
    ({ x, y }) => !map.collision.isSquareBlocked(x, y, FOOTPRINT_HALF_SIZE_TILES),
  )
