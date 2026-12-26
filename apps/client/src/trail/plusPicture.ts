import type Phaser from 'phaser'
import { FREE_SLOT } from '../constants/gateStall'

/** The "+" of a free slot on the owner's sheet, drawn once per game. */
export function plusPicture(scene: Phaser.Scene): { texture: string; frame: string } {
  const { key, side, arm, thick, ink } = FREE_SLOT
  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({}, false)
    const near = (side - thick) / 2
    const far = side / 2 - arm
    g.fillStyle(ink)
      .fillRect(near, far, thick, arm * 2)
      .fillRect(far, near, arm * 2, thick)
    g.generateTexture(key, side, side)
    g.destroy()
  }
  return { texture: key, frame: '__BASE' }
}
