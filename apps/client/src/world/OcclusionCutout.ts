import Phaser from 'phaser'
import { LIGHT_DITHER_SHARE } from '../constants/lighting'
import { FARMER_BODY_HEIGHT_PX, OCCLUSION_CUTOUT } from '../constants/render'
import { bandedShare } from './banding'
import { shapeTexture } from './glowTexture'

/**
 * Spike (beauty pass step 3b, debug `?recorte` only): a soft window cut through a tall piece in front of the farmer,
 * around their body, instead of fading the whole piece. The piece gets an inverted mask among its internal filters
 * (Phaser 4: drawn at the piece's own size, so it costs little). The mask is a dithered disc drawn through a still
 * camera at the origin, so its place is a place in the piece's own picture: where the farmer's body is.
 */
export class OcclusionCutout {
  private readonly holes = new Map<Phaser.GameObjects.Image, Phaser.GameObjects.Image>()
  /** A camera that never moves: the mask's coordinates are the piece picture's own pixels. */
  private readonly still: Phaser.Cameras.Scene2D.Camera
  private footX = 0
  private footY = 0

  constructor(private readonly scene: Phaser.Scene) {
    const { radiusX, radiusY } = OCCLUSION_CUTOUT
    shapeTexture(scene, OCCLUSION_CUTOUT.texture, radiusX * 2, radiusY * 2, (x, y) => {
      const distance = Math.hypot((x + 0.5 - radiusX) / radiusX, (y + 0.5 - radiusY) / radiusY)
      const share = distance >= 1 ? 0 : Math.min(1, (1 - distance) * 2)
      return bandedShare(share, x, y, OCCLUSION_CUTOUT.bands, LIGHT_DITHER_SHARE) * OCCLUSION_CUTOUT.depth
    })
    this.still = new Phaser.Cameras.Scene2D.Camera(0, 0, scene.scale.width, scene.scale.height).setScene(scene, false)
  }

  /** Whether a piece is tall enough for a window; smaller ones keep the plain fade (a hole in a barrel reads as damage). */
  fits(image: Phaser.GameObjects.Image): boolean {
    return image.displayHeight >= OCCLUSION_CUTOUT.minHeight
  }

  /** Moves every open window onto the farmer whose foot is at (footX, footY). */
  follow(footX: number, footY: number): void {
    this.footX = footX
    this.footY = footY
    for (const [image, hole] of this.holes) this.place(image, hole)
  }

  /** Opens or closes the window through one piece. */
  set(image: Phaser.GameObjects.Image, open: boolean): void {
    if (open === this.holes.has(image)) return
    if (!open) {
      image.filters?.internal.clear()
      this.holes.get(image)?.destroy()
      this.holes.delete(image)
      return
    }
    // Not on the display list: only the mask draws it.
    const hole = this.scene.make.image(
      { key: OCCLUSION_CUTOUT.texture } as Phaser.Types.GameObjects.Sprite.SpriteConfig,
      false,
    )
    this.holes.set(image, hole)
    this.place(image, hole)
    if (!image.filters) image.enableFilters()
    image.filters!.internal.clear()
    image.filters!.internal.addMask(hole, true, this.still)
  }

  /** The window in the piece's own picture (px from its top left), whole pixels so the dither holds. */
  private place(image: Phaser.GameObjects.Image, hole: Phaser.GameObjects.Image): void {
    const fromLeft = this.footX - (image.x - image.displayOriginX)
    const localX = image.flipX ? image.width - fromLeft : fromLeft
    const localY = this.footY - FARMER_BODY_HEIGHT_PX / 2 - (image.y - image.displayOriginY)
    hole.setPosition(Math.round(localX), Math.round(localY))
  }
}
