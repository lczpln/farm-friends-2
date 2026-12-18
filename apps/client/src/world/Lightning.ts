import Phaser from 'phaser'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'
import { LIGHTNING } from '../constants/weather'
import { between } from './ambientRandom'

/** Over the light map: a flash lights the night too. */
const OVER_LIGHT_MAP = 2

/**
 * A storm's lightning (#304): now and then a cold flash over the whole view in two quick pulses. The thunder that
 * follows comes with the weather sounds (#309); `onFlash` tells whoever plays it.
 */
export class Lightning {
  private readonly flash: Phaser.GameObjects.Rectangle
  private nextAt: number | undefined
  private flashes = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onFlash: () => void = () => undefined,
  ) {
    this.flash = scene.add
      .rectangle(0, 0, 1, 1, LIGHTNING.colour)
      .setOrigin(0, 0)
      .setDepth(LIGHT_MAP_DEPTH + OVER_LIGHT_MAP)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false)
  }

  /** Flashes so far (scripted checks). */
  get count(): number {
    return this.flashes
  }

  /** Once a frame: `storm` whether a storm is over the place. */
  update(storm: boolean, timeMs: number): void {
    if (!storm) {
      this.nextAt = undefined
      return
    }
    this.nextAt ??= timeMs + between(LIGHTNING.everyMs)
    if (timeMs < this.nextAt) return
    this.nextAt = timeMs + between(LIGHTNING.everyMs)
    this.strike()
  }

  private strike(): void {
    this.flashes += 1
    const view = this.scene.cameras.main.worldView
    this.flash.setPosition(view.x, view.y).setSize(view.width, view.height)
    const pulse = (delayMs: number) =>
      this.scene.time.delayedCall(delayMs, () => {
        this.flash.setVisible(true).setAlpha(LIGHTNING.alpha)
        this.scene.time.delayedCall(LIGHTNING.pulseMs, () => this.flash.setVisible(false))
      })
    pulse(0)
    pulse(LIGHTNING.pulseMs + LIGHTNING.gapMs)
    this.onFlash()
  }
}
