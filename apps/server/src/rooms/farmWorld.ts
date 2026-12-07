import { readFile } from 'node:fs/promises'
import {
  GroundTileset,
  loadTiledMap,
  readGround,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type TiledMap,
} from '@ff2/shared'
import { SERVER_PATHS } from '../paths'

/**
 * Every farm starts from the same map (M3); each farm's own changes live in its owner's doc. Read once at boot:
 * rooms get the map and a fresh copy of its ground.
 */
export interface FarmWorld {
  map: GameMap
  /** A fresh copy of the map's ground, for one farm. */
  newGround: () => Ground
}

export async function loadFarmWorld(): Promise<FarmWorld> {
  const [tiledText, tilesetText] = await Promise.all([
    readFile(SERVER_PATHS.farmMap, 'utf8'),
    readFile(SERVER_PATHS.groundTileset, 'utf8'),
  ])
  const tiled = JSON.parse(tiledText) as TiledMap
  const tileset = new GroundTileset(JSON.parse(tilesetText) as GroundTilesetData)
  const problems: string[] = []
  const ground = readGround(tiled, tileset, problems)
  if (problems.length > 0) throw new Error(`farm ground:\n- ${problems.join('\n- ')}`)
  return { map: loadTiledMap(tiled), newGround: () => ground.clone() }
}
