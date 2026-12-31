import type Phaser from 'phaser'
import { GROUND_TILESET_TEXTURE_KEY } from '../../constants/assets'
import { GroundLayer } from '../../world/GroundLayer'
import type { GroundShadows } from '../../world/GroundShadows'
import { createPieceLayer, type PieceArtFrame } from '../../world/PieceLayer'
import { worldBoundsOf } from '../../world/worldBounds'
import type { LaidMap } from './layTiledMap'

/** A map on the screen: its ground, the picture of each of its pieces (in their order) and their shadows. */
export interface StoodMap {
  groundLayer: GroundLayer
  images: Phaser.GameObjects.Image[]
  shadows: GroundShadows
}

/** Draws a map's ground and what stands on it, the same with a farmer walking there or only looked at. */
export function standMap(scene: Phaser.Scene, laid: LaidMap, artFrame?: PieceArtFrame): StoodMap {
  const { key, map, ground, threshold, sideDoor } = laid
  const groundLayer = new GroundLayer(scene, key, ground, GROUND_TILESET_TEXTURE_KEY, threshold, sideDoor)
  return { groundLayer, ...createPieceLayer(scene, map, worldBoundsOf(map), artFrame) }
}
