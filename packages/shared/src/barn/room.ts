import { BARN_SIZES } from '../constants/barn'
import type { GameMap } from '../maps/GameMap'
import { MAP_SPAWN } from '../maps/mapIds'
export const BARN_FILES = { 4: 'celeiro-4', 8: 'celeiro-8', 12: 'celeiro-12' } as const
export type BuiltBarn = keyof typeof BARN_FILES
export const BARN_FLOOR = { 4: [8, 6], 8: [10, 7], 12: [12, 8] } as const
export function barnSize(map: GameMap) {
  if (!map.doors.some((d) => d.targetSpawn === MAP_SPAWN.farmFromBarn)) return undefined
  return BARN_SIZES.find((size) => BARN_FLOOR[size][0] === map.widthTiles)
}
// Count from the left end of the back wall. Keep the tile at the open end clear for milking.
export function barnStations(size: BuiltBarn) {
  const back = BARN_FLOOR[size][1] - 2
  return Array.from({ length: size }, (_, stall) => {
    const side = stall < back,
      along = side ? back - stall + 0.5 : stall - back + 3.5
    const at = (depth: number) => (side ? { x: depth, y: along } : { x: along, y: depth })
    return { side, position: at(1), feeder: at(0.5), approach: at(2.5) }
  })
}
