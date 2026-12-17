import type Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { TOUR_FEEL, TOUR_HAND_ICON } from '../constants/tour'
import { iconFrame } from './icons'

/**
 * A hand pointing down at a spot of the world (Tio Cedinho's tour, #137): its fingertip rests just above the spot and
 * bobs up and down; it fades in each time it moves to a new spot.
 */
export class PointingHand {
  private readonly image: Phaser.GameObjects.Image
  private readonly beat = { t: 0 }
  private restX = 0
  private restY = 0

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
  ) {
    this.image = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, TOUR_HAND_ICON))
      .setOrigin(0.5, 1)
      .setDepth(depth)
      .setVisible(false)
    scene.tweens.add({
      targets: this.beat,
      t: 1,
      duration: TOUR_FEEL.handBobMs / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onUpdate: () => this.place(),
    })
  }

  get visible(): boolean {
    return this.image.visible
  }

  /** Where the fingertip rests now (world px), for scripted checks. */
  get tip(): { x: number; y: number } {
    return { x: this.restX, y: this.restY }
  }

  /** Points at a world spot: the fingertip just above it. Fades in when it was hidden or somewhere else. */
  pointAt(x: number, y: number): void {
    const restX = Math.round(x)
    const restY = Math.round(y - TOUR_FEEL.handGap)
    const moved = restX !== this.restX || restY !== this.restY
    this.restX = restX
    this.restY = restY
    this.place()
    if (this.image.visible && !moved) return
    this.scene.tweens.killTweensOf(this.image)
    this.image.setVisible(true).setAlpha(0)
    this.scene.tweens.add({ targets: this.image, alpha: 1, duration: TOUR_FEEL.handFadeMs })
  }

  hide(): void {
    this.scene.tweens.killTweensOf(this.image)
    this.image.setVisible(false)
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.beat)
    this.image.destroy()
  }

  /** Whole art pixels only: the bob steps, never blurs. */
  private place(): void {
    this.image.setPosition(this.restX, this.restY - Math.round(this.beat.t * TOUR_FEEL.handBob))
  }
}
