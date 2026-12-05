import Phaser from 'phaser'
import {
  FARMER_PLACEHOLDER_BACK_KEY,
  FARMER_PLACEHOLDER_FRONT_KEY,
  FOOT_SHADOW_KEY,
  WALK_TARGET_KEY,
} from '../constants/assets'
import { FARMER_COLOURS, FARMER_PLACEHOLDER_HEIGHT, FARMER_PLACEHOLDER_WIDTH } from '../constants/player'
import { FOOT_SHADOW_HEIGHT, FOOT_SHADOW_WIDTH, SHADOW_COLOUR } from '../constants/shadow'
import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'

/**
 * Textures drawn at boot for things atelier has not made yet. Each goes away when its art lands:
 * the farmer (atelier character, road B, diagonal directions) and the walk target marker.
 */
export function createPlaceholderTextures(scene: Phaser.Scene): void {
  drawFarmer(scene, FARMER_PLACEHOLDER_FRONT_KEY, true)
  drawFarmer(scene, FARMER_PLACEHOLDER_BACK_KEY, false)

  const graphics = scene.make.graphics({}, false)
  graphics
    .fillStyle(SHADOW_COLOUR, 1)
    .fillEllipse(FOOT_SHADOW_WIDTH / 2, FOOT_SHADOW_HEIGHT / 2, FOOT_SHADOW_WIDTH, FOOT_SHADOW_HEIGHT)
  graphics.generateTexture(FOOT_SHADOW_KEY, FOOT_SHADOW_WIDTH, FOOT_SHADOW_HEIGHT)
  graphics.clear()

  graphics
    .lineStyle(1, FARMER_COLOURS.hat, 1)
    .strokePoints(
      [
        new Phaser.Math.Vector2(TILE_WIDTH / 2, 0.5),
        new Phaser.Math.Vector2(TILE_WIDTH - 0.5, TILE_HEIGHT / 2),
        new Phaser.Math.Vector2(TILE_WIDTH / 2, TILE_HEIGHT - 0.5),
        new Phaser.Math.Vector2(0.5, TILE_HEIGHT / 2),
      ],
      true,
    )
  graphics.generateTexture(WALK_TARGET_KEY, TILE_WIDTH, TILE_HEIGHT)
  graphics.destroy()
}

/** A blocky farmer: hat, head, shirt, overalls, boots; the front view shows the face. */
function drawFarmer(scene: Phaser.Scene, key: string, front: boolean): void {
  const width = FARMER_PLACEHOLDER_WIDTH
  const height = FARMER_PLACEHOLDER_HEIGHT
  const g = scene.make.graphics({}, false)
  g.fillStyle(FARMER_COLOURS.outline).fillRect(1, 2, width - 2, height - 2)
  g.fillStyle(FARMER_COLOURS.outline).fillRect(0, 4, width, 2)
  g.fillStyle(FARMER_COLOURS.hat)
    .fillRect(1, 4, width - 2, 1)
    .fillRect(2, 3, width - 4, 2)
  g.fillStyle(FARMER_COLOURS.hatBand).fillRect(2, 5, width - 4, 1)
  g.fillStyle(front ? FARMER_COLOURS.skin : FARMER_COLOURS.hatBand).fillRect(2, 6, width - 4, 4)
  g.fillStyle(FARMER_COLOURS.shirt).fillRect(2, 10, width - 4, 5)
  g.fillStyle(FARMER_COLOURS.overalls).fillRect(3, front ? 11 : 13, width - 6, front ? 7 : 5)
  g.fillStyle(FARMER_COLOURS.overalls).fillRect(2, 15, width - 4, 3)
  g.fillStyle(FARMER_COLOURS.boots)
    .fillRect(2, 18, 2, 3)
    .fillRect(width - 4, 18, 2, 3)
  if (front)
    g.fillStyle(FARMER_COLOURS.outline)
      .fillRect(3, 8, 1, 1)
      .fillRect(width - 4, 8, 1, 1)
  g.generateTexture(key, width, height)
  g.destroy()
}
