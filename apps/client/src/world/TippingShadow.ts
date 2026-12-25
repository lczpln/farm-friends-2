import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import type { SunShadowKey } from '../constants/shadow'
import { CROWN_FROM_TOP } from '../constants/wilds'
import { layShadow, type ShadowStamp } from './pieceShadow'
import { shadowSweep, tippedShadowShift } from './sunShadow'

/**
 * The ground shadow of a tree coming down (Lucas, 2026-12-25: it used to be gone at the last blow, with the tree still
 * standing). It starts as the standing tree's shadow lay, slides under the crown as that comes down and leaves with it.
 * Baked once, then only moved.
 */
export class TippingShadow {
  private readonly texture: Phaser.GameObjects.RenderTexture
  /** How high the crown's middle stands over the foot (world px). */
  private readonly crownHeight: number

  constructor(
    private readonly scene: Phaser.Scene,
    stamp: ShadowStamp,
    private readonly sun: SunShadowKey,
    private readonly alpha: number,
  ) {
    const frame = scene.textures.getFrame(PIECES_ATLAS_KEY, stamp.frame)
    const left = Math.floor(stamp.x - frame.realWidth * stamp.pivotX)
    const top = Math.floor(stamp.y - frame.realHeight * stamp.pivotY)
    const reach = shadowSweep(stamp.height, sun).at(-1)!
    this.crownHeight = frame.realHeight * (stamp.pivotY - CROWN_FROM_TOP)
    this.texture = scene.add
      .renderTexture(left, top, frame.realWidth + reach.x + 1, frame.realHeight + reach.y + 1)
      .setOrigin(0, 0)
      .setAlpha(alpha)
      .setDepth(DEPTH.shadows)
    layShadow(this.texture, left, top, stamp, sun)
    this.texture.render()
  }

  /** From now on it lies under `tree`, the falling copy, which stands on its foot now: it fades and goes with it. */
  follow(tree: Phaser.GameObjects.Image): void {
    const { texture, scene } = this
    const from = { x: texture.x - tree.x, y: texture.y - tree.y }
    const align = () => {
      const shift = tippedShadowShift(this.crownHeight, tree.angle, tree.scaleY, this.sun)
      texture
        .setPosition(Math.round(tree.x + from.x + shift.x), Math.round(tree.y + from.y + shift.y))
        .setAlpha(this.alpha * tree.alpha)
    }
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, align)
    tree.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, align)
      texture.destroy()
    })
  }
}
