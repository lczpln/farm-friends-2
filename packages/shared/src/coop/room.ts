import { COOP_SIZES } from '../constants/coop'
import type { GameMap, MapDoor } from '../maps/GameMap'
import { INTERIOR_MAP, MAP_SPAWN } from '../maps/mapIds'
import type { Vec2 } from '../iso/vector'

export const LIVESTOCK_DOOR_OFFSET = { x: 0, y: 2 } as const
export const COOP_FILES = { 4: 'galinheiro-4', 8: 'galinheiro-8', 12: 'galinheiro-12' } as const
export type BuiltCoop = keyof typeof COOP_FILES
export const COOP_FLOOR = { 4: [6, 5], 8: [8, 6], 12: [10, 7] } as const
export function coopStations(size: BuiltCoop) {
  const [width, height] = COOP_FLOOR[size]
  return Array.from({ length: size }, (_, i) => ({
    feeder: { x: 1 + ((i + 0.5) * (width - 1)) / size, y: 0.5 },
    nest: { x: 0.5, y: 1 + ((i + 0.5) * (height - 1)) / size },
  }))
}
/** The building can move. Its approach tile doubles as the return spawn. */
export function livestockEntrance(
  p: Vec2,
  area: typeof INTERIOR_MAP.coop | typeof INTERIOR_MAP.barn | typeof INTERIOR_MAP.estufa = INTERIOR_MAP.coop,
): { door: MapDoor; spawn: Vec2 } {
  const x = p.x + LIVESTOCK_DOOR_OFFSET.x,
    y = p.y + LIVESTOCK_DOOR_OFFSET.y
  return {
    spawn: { x, y },
    door: {
      name: area,
      targetMap: area,
      targetSpawn: MAP_SPAWN.houseFromFarm,
      interior: true,
      area: [
        { x: x - 0.5, y: y - 0.5 },
        { x: x + 0.5, y: y - 0.5 },
        { x: x + 0.5, y: y + 0.5 },
        { x: x - 0.5, y: y + 0.5 },
      ],
    },
  }
}
export function roomSize(room: GameMap) {
  if (!room.doors.some((d) => d.targetSpawn === MAP_SPAWN.farmFromCoop)) return undefined
  return COOP_SIZES.find((size) => room.pieces.some((p) => p.piece === 'galinheiro-chao_' + size))
}
