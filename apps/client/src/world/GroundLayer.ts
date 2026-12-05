import { MAP_LAYER, TILE_HALF_WIDTH } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'

/**
 * Draws a Tiled iso map's ground layer. Phaser places a tile's bounding box at (u - v) * half width, so the layer is
 * shifted half a tile left to put the map's top corner at world (0, 0), as in @ff2/shared's projection.
 */
export function createGroundLayer(
  scene: Phaser.Scene,
  mapKey: string,
  tilesetName: string,
  tilesetTextureKey: string,
): Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer {
  const tilemap = scene.make.tilemap({ key: mapKey })
  const tileset = tilemap.addTilesetImage(tilesetName, tilesetTextureKey)
  if (!tileset) throw new Error(`tileset "${tilesetName}" is not in map "${mapKey}"`)
  const layer = tilemap.createLayer(MAP_LAYER.ground, tileset, -TILE_HALF_WIDTH, 0)
  if (!layer) throw new Error(`map "${mapKey}" has no "${MAP_LAYER.ground}" layer`)
  return layer.setDepth(DEPTH.ground)
}
