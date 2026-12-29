import Phaser from 'phaser'
import { COUNT_LIMIT_FEEL } from '../../constants/countDisc'
import { THEFT_BADGE, THEFT_BADGE_LOCK } from '../../constants/theft'
import { THIEF_FACE } from '../../constants/thiefFace'
import { Pip } from '../kit/Pip'
import { ensurePixelTexture } from '../kit/pixelTexture'

/**
 * The HUD's small thief on a friend's line (Lucas 2026-12-23): a pip counts how many times the player may still take
 * from that farm today; at none the thief fades behind a padlock.
 */
export class TheftBadge {
  private readonly face: Phaser.GameObjects.Image
  private readonly count: Pip
  private readonly lock: Pip
  private left = 0

  constructor(scene: Phaser.Scene, depth: number, onTap: () => void) {
    ensurePixelTexture(scene, THIEF_FACE)
    const { width, height } = THEFT_BADGE.touch
    this.face = scene.add.image(0, 0, THIEF_FACE.key).setScrollFactor(0).setDepth(depth)
    this.face
      .setInteractive({
        hitArea: new Phaser.Geom.Rectangle(0, (this.face.height - height) / 2, width, height),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
    this.count = new Pip(scene, THEFT_BADGE.pip, depth + 1, true)
    this.lock = new Pip(scene, THEFT_BADGE_LOCK, depth + 1)
  }

  /** From the face's left to the pip's right. */
  get width(): number {
    return Math.ceil(this.face.width / 2 + THEFT_BADGE.pip.offsetX + THEFT_BADGE.pip.size / 2)
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.face
  }

  /** How many times are left today. */
  set(left: number): void {
    this.left = left
    if (left > 0) {
      this.count.show(left, false)
      this.lock.hide()
    } else {
      this.count.hide()
      this.lock.show(1, false)
    }
  }

  /** Lays the badge out from its left edge, centred on `middle`. */
  place(left: number, middle: number, alpha: number, shown: boolean): void {
    const x = Math.round(left + this.face.width / 2)
    const { offsetX, offsetY, size } = THEFT_BADGE.pip
    // The pip hangs below the face: what is centred is the two together.
    const y = Math.round(middle - (offsetY + size / 2 - this.face.height / 2) / 2)
    this.face
      .setPosition(x, y)
      .setVisible(shown)
      .setAlpha(this.left > 0 ? alpha : alpha * COUNT_LIMIT_FEEL.iconAlpha)
    for (const pip of [this.count, this.lock]) pip.setPosition(x + offsetX, y + offsetY, alpha, shown)
  }

  destroy(): void {
    this.face.destroy()
    this.count.destroy()
    this.lock.destroy()
  }
}
