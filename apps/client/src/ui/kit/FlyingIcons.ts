import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { FEEL, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'

export interface ScreenPoint {
  x: number
  y: number
}

/**
 * Icons that fly across the screen in an arc to where they land (harvest to the bag, coins to the réis), from a
 * pool of images so a burst allocates nothing.
 */
export class FlyingIcons {
  private readonly pool: Phaser.GameObjects.Image[] = []

  constructor(private readonly scene: Phaser.Scene) {}

  /**
   * Flies `count` copies of an icon, one after another; `onLand` runs as each one lands. An icon that starts as
   * something smaller in the world (a stone off a rock) starts at `fromScale` and grows to the bag's size on the way.
   */
  fly(
    iconId: string,
    from: ScreenPoint,
    to: () => ScreenPoint,
    count = 1,
    onLand: () => void = () => {},
    fromScale = 1,
  ): void {
    const frame = iconFrame(this.scene, iconId)
    for (let i = 0; i < count; i++) {
      const icon = this.take().setFrame(frame).setPosition(from.x, from.y).setAlpha(0).setScale(fromScale)
      const flight = { t: 0 }
      this.scene.tweens.add({
        targets: flight,
        t: 1,
        delay: i * FEEL.flyStaggerMs,
        duration: FEEL.flyMs,
        ease: 'Sine.easeIn',
        onStart: () => icon.setAlpha(1).setVisible(true),
        onUpdate: () => {
          const end = to()
          const x = Phaser.Math.Linear(from.x, end.x, flight.t)
          const lift = Math.sin(flight.t * Math.PI) * FEEL.flyArc
          icon.setPosition(Math.round(x), Math.round(Phaser.Math.Linear(from.y, end.y, flight.t) - lift))
          icon.setScale(Phaser.Math.Linear(fromScale, 1, flight.t))
        },
        onComplete: () => {
          icon.setVisible(false)
          this.pool.push(icon)
          onLand()
        },
      })
    }
  }

  private take(): Phaser.GameObjects.Image {
    return (
      this.pool.pop() ??
      this.scene.add
        .image(0, 0, ICONS_KEY)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + 10)
    )
  }
}
