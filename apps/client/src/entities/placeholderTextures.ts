import Phaser from 'phaser'
import { FOOT_SHADOW_KEY, WALK_TARGET_KEY, WALK_TARGET_COLOUR } from '../constants/assets'
import { FOOT_SHADOW_HEIGHT, FOOT_SHADOW_WIDTH, SHADOW_COLOUR } from '../constants/shadow'
import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'

/**
 * Textures drawn at boot for things atelier has not made yet. Each goes away when its art lands:
 * the character's foot shadow (atelier exports one per character; not loaded yet) and the walk target marker.
 */
export function createPlaceholderTextures(scene: Phaser.Scene): void {
  const graphics = scene.make.graphics({}, false)
  graphics
    .fillStyle(SHADOW_COLOUR, 1)
    .fillEllipse(FOOT_SHADOW_WIDTH / 2, FOOT_SHADOW_HEIGHT / 2, FOOT_SHADOW_WIDTH, FOOT_SHADOW_HEIGHT)
  graphics.generateTexture(FOOT_SHADOW_KEY, FOOT_SHADOW_WIDTH, FOOT_SHADOW_HEIGHT)
  graphics.clear()

  graphics
    .lineStyle(1, WALK_TARGET_COLOUR, 1)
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
