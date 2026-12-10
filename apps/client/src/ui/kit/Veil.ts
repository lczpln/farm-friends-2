import Phaser from 'phaser'
import { VEIL } from '../../constants/ui'

/**
 * A dark veil over the world, under the HUD and the notices: the world is still there but cannot be played. It
 * fades in and out, and follows the window's size.
 */
export class Veil {
  private readonly rect: Phaser.GameObjects.Rectangle

  constructor(private readonly scene: Phaser.Scene) {
    this.rect = scene.add
      .rectangle(0, 0, scene.scale.width, scene.scale.height, VEIL.colour, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(VEIL.depth)
      .setAlpha(0)
      .setVisible(false)
    const resize = (size: Phaser.Structs.Size) => this.rect.setSize(size.width, size.height)
    scene.scale.on(Phaser.Scale.Events.RESIZE, resize)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, resize))
  }

  get isShown(): boolean {
    return this.rect.visible
  }

  show(alpha: number = VEIL.alpha): void {
    this.fadeTo(alpha)
  }

  hide(): void {
    if (this.rect.visible) this.fadeTo(0)
  }

  private fadeTo(alpha: number): void {
    this.scene.tweens.killTweensOf(this.rect)
    this.rect.setVisible(true)
    this.scene.tweens.add({
      targets: this.rect,
      alpha,
      duration: VEIL.fadeMs,
      onComplete: () => this.rect.setVisible(alpha > 0),
    })
  }
}
