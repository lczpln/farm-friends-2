import { readFile } from 'node:fs/promises'
import { loadTiledMap, START_MAP_ID, type Location, type TiledMap } from '@ff2/shared'

/** The farm map and the spawn point a new farmer wakes up on (same names the client uses). */
const FARM_MAP_URL = new URL('../../../maps/farm.tmj', import.meta.url)
const START_SPAWN = 'start'

export async function loadFarmSpawn(): Promise<Location> {
  const map = loadTiledMap(JSON.parse(await readFile(FARM_MAP_URL, 'utf8')) as TiledMap)
  const spawn = map.spawns.get(START_SPAWN)
  if (!spawn) throw new Error(`farm map has no "${START_SPAWN}" spawn`)
  return { mapId: START_MAP_ID, x: spawn.x, y: spawn.y }
}
