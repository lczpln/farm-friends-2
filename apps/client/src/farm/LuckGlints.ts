import type Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { LUCK_GLINT } from '../constants/luck'
import { addStripAnimation } from '../entities/asepriteSheet'

const LOOP_FOREVER = -1
/** Each glint starts this share of the loop after the one before: neighbours never twinkle together. */
const APART = 0.618

/** The middle of what the plant's picture shows (world px), whatever its size and the empty room round it. */
function middleOfLeaves({ x, y, frame, originX, originY, scaleX, scaleY }: Phaser.GameObjects.Image): [number, number] {
  const middleX = frame.x + frame.cutWidth / 2 - originX * frame.realWidth
  const middleY = frame.y + frame.cutHeight / 2 - originY * frame.realHeight
  return [Math.round(x + middleX * scaleX), Math.round(y + middleY * scaleY)]
}

/** A small gold glint on the leaves of each plant with a friend's good luck powder on it (#359), until it is harvested. */
export class LuckGlints {
  private readonly glints = new Map<string, Phaser.GameObjects.Sprite>()

  constructor(private readonly scene: Phaser.Scene) {}

  /** The plant of a cell, and whether it is lucky. */
  set(key: string, plant: Phaser.GameObjects.Image, isLucky: boolean): void {
    if (!isLucky) return this.hide(key)
    const glint = this.glints.get(key) ?? this.newGlint(key)
    // Just over its plant, never over the night's light: whoever stands before the plant covers it.
    glint
      ?.setPosition(...middleOfLeaves(plant))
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
      .play({ key: art, startFrame: Math.floor(((this.glints.size * APART) % 1) * strip.frames) })
    this.glints.set(key, glint)
    this.scene.tweens.add({ targets: glint, alpha: 1, delay: LUCK_GLINT.afterMs, duration: LUCK_GLINT.fadeMs })
    return glint
  }
}
