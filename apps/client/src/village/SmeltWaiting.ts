import Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { SMELT_FEEL } from '../constants/forge'
import { addIcon, iconFrame } from '../ui/icons'

/**
 * Bars smelting at Dona Cida's forge (#173) until 05:00: the first waiting bar floats over the fire, bobbing, so the
 * ore left there reads as kept (critic r1). Gone once nothing waits.
 */
export class SmeltWaiting {
  private icon: Phaser.GameObjects.Image | undefined
  private shown: string | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    /** The fire's spot in the world. */
    private readonly fire: () => { x: number; y: number },
    /** The bar waiting, or undefined. */
    private readonly waiting: () => string | undefined,
  ) {
    const check = () => this.update()
    scene.events.on(Phaser.Scenes.Events.UPDATE, check)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, check))
  }

  private update(): void {
    const bar = this.waiting()
    if (bar === this.shown) return
    this.shown = bar
    if (!bar) {
      this.icon?.destroy()
      this.icon = undefined
      return
    }
    if (this.icon) {
      this.icon.setFrame(iconFrame(this.scene, bar))
      return
    }
    const { above, bob, bobMs, scale } = SMELT_FEEL.waiting
    const at = this.fire()
    this.icon = addIcon(this.scene, at.x, at.y - above, bar)
      .setScale(scale)
      .setDepth(DEPTH.names - 3)
    this.scene.tweens.add({
      targets: this.icon,
      y: at.y - above - bob,
      duration: bobMs,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    })
  }
}
