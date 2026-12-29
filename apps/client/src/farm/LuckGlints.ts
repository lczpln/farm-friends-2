import type Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { LUCK_GLINT } from '../constants/luck'
import { addStripAnimation } from '../entities/asepriteSheet'

const LOOP_FOREVER = -1

/** The gold specks over each plant with a friend's good luck powder on it (#359), until it is harvested. */
export class LuckGlints {
  private readonly glints = new Map<string, Phaser.GameObjects.Sprite>()

  constructor(private readonly scene: Phaser.Scene) {}

  /** The plant of a cell, and whether it is lucky. */
  set(key: string, plant: Phaser.GameObjects.Image, isLucky: boolean): void {
    if (!isLucky) return this.hide(key)
    const glint = this.glints.get(key) ?? this.newGlint(key)
    // Just over its plant, never over the night's light: whoever stands before the plant covers it.
    glint
      ?.setPosition(plant.x, plant.y)
      .setScale(plant.scaleX)
      .setDepth(plant.depth + 1)
  }

  hide(key: string): void {
    this.glints.get(key)?.destroy()
    this.glints.delete(key)
  }

  destroy(): void {
    for (const key of [...this.glints.keys()]) this.hide(key)
  }

  /** It comes up slowly, as the powder that brings it is still in the air. */
  private newGlint(key: string): Phaser.GameObjects.Sprite | undefined {
    const { key: art, origin } = EFFECT.luckGlint
    const strip = addStripAnimation(this.scene, art, LOOP_FOREVER)
    if (!strip) return undefined
    const glint = this.scene.add
      .sprite(0, 0, art)
      .setOrigin(...origin)
      .setAlpha(0)
      // Each at its own point of the loop: a row of them never twinkles as one.
      .play({ key: art, startFrame: this.glints.size % strip.frames })
    this.glints.set(key, glint)
    this.scene.tweens.add({ targets: glint, alpha: 1, delay: LUCK_GLINT.afterMs, duration: LUCK_GLINT.fadeMs })
    return glint
  }
}
