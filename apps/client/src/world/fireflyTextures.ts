import type Phaser from 'phaser'
import { AMBIENT_TEXTURE, FIREFLIES } from '../constants/ambient'
import { LIGHT_DITHER_SHARE } from '../constants/lighting'
import { fireflyShape, haloShare } from './ambientShapes'
import { bandedShare } from './banding'
import { shapeTexture } from './glowTexture'

/** The heart's picture (world px, even so its heart is 2x2): heart and a small cross. */
const HEART_SIZE = 6

/** The firefly's two pictures, its heart and the halo round it, painted once per game. */
export function paintFireflyTextures(scene: Phaser.Scene): void {
  // Drawing them again would leave the fireflies already on show without a picture.
  if (scene.textures.exists(AMBIENT_TEXTURE.firefly)) return
  shapeTexture(scene, AMBIENT_TEXTURE.firefly, HEART_SIZE, HEART_SIZE, (x, y) => fireflyShape(x, y, HEART_SIZE))
  const size = FIREFLIES.haloRadius * 2
  shapeTexture(scene, AMBIENT_TEXTURE.fireflyHalo, size, size, (x, y) => {
    const share = haloShare(Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2), FIREFLIES.haloRadius)
    return bandedShare(share, x, y, FIREFLIES.haloBands, LIGHT_DITHER_SHARE) * FIREFLIES.haloStrength
  })
}
