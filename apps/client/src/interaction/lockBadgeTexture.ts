import type Phaser from 'phaser'
import { LOCK_BADGE } from '../constants/interaction'

/**
 * Draws the padlock badge of a locked bubble (#405) as a texture, once at boot, from its pixel rows. Provisional, like
 * the paper bubble: an atelier icon can take its key later.
 */
export function createLockBadgeTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(LOCK_BADGE.key)) return
  const { rows, colours } = LOCK_BADGE
  const g = scene.make.graphics({}, false)
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const colour = colours[row[x] as keyof typeof colours]
      if (colour !== undefined) g.fillStyle(colour).fillRect(x, y, 1, 1)
    }
  })
  g.generateTexture(LOCK_BADGE.key, rows[0]!.length, rows.length)
  g.destroy()
}
