import { readFile } from 'node:fs/promises'
import { loadTiledMap, MAP_ID, type GameMap, type MapId, type TiledMap, type Vec2 } from '@ff2/shared'
import { SERVER_PATHS } from '../paths'

/** Every map the server plays, read once at boot: doors between them are checked against both ends. */
export interface WorldMaps {
  farm: GameMap
  village: GameMap
  mine: GameMap
  /** A named spawn of a map (where a door puts the player). */
  spawnOf: (mapId: MapId, spawn: string) => Vec2 | undefined
}

export async function loadWorldMaps(farm: GameMap): Promise<WorldMaps> {
  const village = loadTiledMap(JSON.parse(await readFile(SERVER_PATHS.villageMap, 'utf8')) as TiledMap)
  const mine = loadTiledMap(JSON.parse(await readFile(SERVER_PATHS.mineMap, 'utf8')) as TiledMap)
  const byId: Readonly<Record<MapId, GameMap>> = { [MAP_ID.farm]: farm, [MAP_ID.village]: village, [MAP_ID.mine]: mine }
  return { farm, village, mine, spawnOf: (mapId, spawn) => byId[mapId].spawns.get(spawn) }
}
