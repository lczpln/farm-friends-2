import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { FARMER_GHOST_ALPHA } from '../constants/render'

/**
 * A see-through copy of the farmer drawn above everything while a piece in front of them is faded, so the farmer
 * still reads through the house. It copies the sprite's frame, place and flip every frame it shows.
 */
export class FarmerGhost {
  private readonly ghost: Phaser.GameObjects.Image

  constructor(
    scene: Phaser.Scene,
    private readonly farmer: Phaser.GameObjects.Sprite,
  ) {
    this.ghost = scene.add
      .image(0, 0, farmer.texture.key)
      .setAlpha(FARMER_GHOST_ALPHA)
      .setDepth(DEPTH.farmerGhost)
      .setVisible(false)
  }

  update(show: boolean): void {
    this.ghost.setVisible(show)
    if (!show) return
    const { farmer } = this
    this.ghost
      .setTexture(farmer.texture.key, farmer.frame.name)
      .setOrigin(farmer.originX, farmer.originY)
      .setPosition(farmer.x, farmer.y)
      .setScale(farmer.scaleX, farmer.scaleY)
      .setFlip(farmer.flipX, farmer.flipY)
  }
}
