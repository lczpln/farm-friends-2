import type Phaser from 'phaser'
import { LOCK_BADGE } from '../constants/interaction'
import { ensurePixelTexture } from '../ui/kit/pixelTexture'

/**
 * Draws the padlock badge of a locked bubble (#405) as a texture, once at boot, from its pixel rows. Provisional, like
 * the paper bubble: an atelier icon can take its key later.
 */
export function createLockBadgeTexture(scene: Phaser.Scene): void {
  ensurePixelTexture(scene, LOCK_BADGE)
}
