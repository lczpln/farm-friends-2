import Phaser from 'phaser'
import { ORDERS_LOOK } from '../constants/orders'

/** The shadow a cut paper throws on the wood under it: its own shape, dark, a little down and right. */
export function addPaperShade(scene: Phaser.Scene, paper: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
  const { x, y, colour, alpha } = ORDERS_LOOK.ticket.shade
  return scene.add
    .image(paper.x + x, paper.y + y, paper.texture.key)
    .setOrigin(0, 0)
    .setTintMode(Phaser.TintModes.FILL)
    .setTint(colour)
    .setAlpha(alpha)
}
