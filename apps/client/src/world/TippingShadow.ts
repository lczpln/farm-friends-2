import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { OCCLUDED_FOLIAGE_ALPHA } from '../constants/render'
import { TIPPED_SHADOW_WIDTH, type SunShadowKey } from '../constants/shadow'
import { CROWN_FROM_TOP } from '../constants/wilds'
import { layShadow, type ShadowStamp } from './pieceShadow'
import { shadowCast, shadowSweep, tippedShadowShift, type ShadowOffset } from './sunShadow'

/**
 * The ground shadow of a tree coming down (Lucas, 2026-12-25: it used to be gone at the last blow, with the tree still
 * standing). It starts as the standing tree's shadow lay, slides under the crown as that comes down and leaves with it.
 * Baked once, then only moved.
 */
export class TippingShadow {
  private readonly texture: Phaser.GameObjects.RenderTexture
  /** Where the crown's shadow lies from the foot while the tree stands (world px): the texture hangs by this point. */
  private readonly cast: ShadowOffset
  /** How high the crown's middle stands over the foot (world px). */
  private readonly crownHeight: number

  constructor(
    private readonly scene: Phaser.Scene,
    stamp: ShadowStamp,
    sun: SunShadowKey,
    private readonly alpha: number,
  ) {
    const frame = scene.textures.getFrame(PIECES_ATLAS_KEY, stamp.frame)
    const left = Math.floor(stamp.x - frame.realWidth * stamp.pivotX)
    const top = Math.floor(stamp.y - frame.realHeight * stamp.pivotY)
    const reach = shadowSweep(stamp.height, sun).at(-1)!
    const width = frame.realWidth + reach.x + 1
    const height = frame.realHeight + reach.y + 1
    this.crownHeight = frame.realHeight * (stamp.pivotY - CROWN_FROM_TOP)
    this.cast = shadowCast(this.crownHeight, sun)
    const x = stamp.x + this.cast.x
    const y = stamp.y + this.cast.y
    this.texture = scene.add
      .renderTexture(x, y, width, height)
      .setOrigin((x - left) / width, (y - top) / height)
      .setAlpha(alpha)
      .setDepth(DEPTH.shadows)
    layShadow(this.texture, left, top, stamp, sun)
    this.texture.render()
  }

  /** From now on it lies under `tree`, the falling copy, which stands on its foot now: it fades and goes with it. */
  follow(tree: Phaser.GameObjects.Image): void {
    const { texture, scene, cast, crownHeight } = this
    const align = () => {
      const shift = tippedShadowShift(crownHeight, tree.angle, tree.scaleY, cast)
      const tipped = 1 - Math.max(0, Math.cos(tree.rotation))
      texture
        .setPosition(Math.round(tree.x + cast.x + shift.x), Math.round(tree.y + cast.y + shift.y))
        .setScale(1 - (1 - TIPPED_SHADOW_WIDTH) * tipped, 1)
        // A tree a farmer shows through still keeps the sun off the grass.
        .setAlpha(this.alpha * Math.min(1, tree.alpha / OCCLUDED_FOLIAGE_ALPHA))
    }
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, align)
    tree.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, align)
      texture.destroy()
    })
  }
}
