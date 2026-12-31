import {
  GroundTileset,
  loadTiledMap,
  readGround,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type MapDoor,
  type TiledMap,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { GROUND_TILESET_INFO_KEY } from '../../constants/assets'

/** A map laid out: its things, its ground and the picture of its tiles. */
export interface LaidMap {
  /** The tilemap in the cache the ground is drawn from. */
  key: string
  map: GameMap
  ground: Ground
  /** The way out through the front edge: the ground goes on under it. */
  threshold?: MapDoor
  /** The way out through the left side. */
  sideDoor?: MapDoor
}

/** Reads a Tiled map already in the cache. */
export function layTiledMap(scene: Phaser.Scene, key: string): LaidMap {
  const tiled = scene.cache.tilemap.get(key).data as TiledMap
  const tileset = new GroundTileset(scene.cache.json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
  const problems: string[] = []
  const ground = readGround(tiled, tileset, problems)
  if (problems.length > 0) throw new Error(`${key} ground:\n- ${problems.join('\n- ')}`)
  return { key, map: loadTiledMap(tiled), ground }
}
