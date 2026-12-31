import {
  buildTrailMap,
  GroundTileset,
  loadTiledMap,
  readGround,
  TRAIL_GATE_KIND,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type MapTilesets,
  type TiledMap,
  type TilesetFile,
  type TrailGate,
} from '@ff2/shared'
import Phaser from 'phaser'
import { GROUND_TILESET_INFO_KEY, TRAIL_MAP_KEY, TRAIL_TILESETS } from '../constants/assets'

/** The trail's map from its gates, with the same builder and tilesets as the server's (shared). */
export function trailOf(
  scene: Phaser.Scene,
  gates: readonly TrailGate[],
): { tiled: TiledMap; map: GameMap; ground: Ground } {
  const { json } = scene.cache
  const tilesets: MapTilesets = {
    ground: json.get(TRAIL_TILESETS.ground.key) as TilesetFile,
    pieces: json.get(TRAIL_TILESETS.pieces.key) as TilesetFile,
  }
  const tileset = new GroundTileset(json.get(GROUND_TILESET_INFO_KEY) as GroundTilesetData)
  const own = gates.find((gate) => gate.kind === TRAIL_GATE_KIND.own)
  const tiled = buildTrailMap(gates, tilesets, tileset, own?.farm)
  const problems: string[] = []
  const ground = readGround(tiled, tileset, problems)
  if (problems.length > 0) throw new Error(`trail ground:\n- ${problems.join('\n- ')}`)
  return { tiled, map: loadTiledMap(tiled), ground }
}

/** Lays it where the ground layer reads its map from, the tilemap cache, in place of the last trail's. */
export function layTrail(scene: Phaser.Scene, gates: readonly TrailGate[]): { map: GameMap; ground: Ground } {
  const { tiled, map, ground } = trailOf(scene, gates)
  const { tilemap } = scene.cache
  if (tilemap.exists(TRAIL_MAP_KEY)) tilemap.remove(TRAIL_MAP_KEY)
  tilemap.add(TRAIL_MAP_KEY, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: tiled })
  return { map, ground }
}
