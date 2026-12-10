import type Phaser from 'phaser'
import { LIGHT_DITHER_SHARE } from '../constants/lighting'
import { FARMER_BODY_HEIGHT_PX, OCCLUSION_CUTOUT } from '../constants/render'
import { bandedShare } from './banding'
import { shapeTexture } from './glowTexture'

/**
 * Spike (beauty pass step 3b, debug `?recorte` only): a soft round window cut through the pieces in front of the
 * farmer, around their body, instead of fading the whole piece. Each such piece gets an inverted mask filter
 * (Phaser 4, external: laid in the camera's view, so one shared disc in world space follows the farmer). A piece's
 * mask is on only while it hides the farmer. Measured cost in SwiftShader: about +16 ms a frame while a window is
 * open (a full-view pass per masked piece); an internal, piece-sized mask would be cheap but did not line up yet.
 */
export class OcclusionCutout {
  private readonly hole: Phaser.GameObjects.Image
  private readonly masked = new Set<Phaser.GameObjects.Image>()

  constructor(scene: Phaser.Scene) {
    const size = OCCLUSION_CUTOUT.radius * 2
    shapeTexture(scene, OCCLUSION_CUTOUT.texture, size, size, (x, y) => {
      const distance = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / OCCLUSION_CUTOUT.radius
      const share = distance >= 1 ? 0 : Math.min(1, (1 - distance) * 2)
      return bandedShare(share, x, y, OCCLUSION_CUTOUT.bands, LIGHT_DITHER_SHARE) * OCCLUSION_CUTOUT.depth
    })
    // Not on the display list: only the masks draw it.
    this.hole = scene.make.image(
      { key: OCCLUSION_CUTOUT.texture } as Phaser.Types.GameObjects.Sprite.SpriteConfig,
      false,
    )
  }

  /** Moves the window onto the farmer whose foot is at (footX, footY). */
  follow(footX: number, footY: number): void {
    this.hole.setPosition(Math.round(footX), Math.round(footY - FARMER_BODY_HEIGHT_PX / 2))
  }

  /** Opens or closes the window through one piece. */
  set(image: Phaser.GameObjects.Image, open: boolean): void {
    if (open === this.masked.has(image)) return
    if (open) {
      if (!image.filters) image.enableFilters()
      image.filters!.external.clear()
      image.filters!.external.addMask(this.hole, true)
      this.masked.add(image)
    } else {
      image.filters?.external.clear()
      this.masked.delete(image)
    }
  }
}
