import type Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { LUCK_GLINT } from '../constants/luck'
import { addStripAnimation, LOOP_FOREVER } from '../entities/asepriteSheet'
import { keepOver } from '../world/hangOnPiece'

/** Offset the loop along both plot axes so harvesting and replanting never synchronise neighbours. */
const PHASE_STEP = { u: 0.618, v: 0.25 }

function startFrame(key: string, frames: number): number {
  const [u, v] = key.split(',').map(Number) as [number, number]
  return Math.floor(((u * PHASE_STEP.u + v * PHASE_STEP.v) % 1) * frames)
}

/** Stars rise from the centre of a lucky plot until harvest, even while the plant changes height. */
export class LuckGlints {
  private readonly glints = new Map<string, Phaser.GameObjects.Sprite>()

  constructor(private readonly scene: Phaser.Scene) {}

  /** The plant of a cell, and whether it is lucky. */
  set(key: string, plant: Phaser.GameObjects.Image, isLucky: boolean): void {
    if (!isLucky) return this.hide(key)
    const glint = this.glints.get(key) ?? this.newGlint(key, plant)
    glint?.setPosition(plant.x, plant.y).setScale(plant.scaleX)
  }

  hide(key: string): void {
    this.glints.get(key)?.destroy()
    this.glints.delete(key)
  }

  destroy(): void {
    for (const key of [...this.glints.keys()]) this.hide(key)
  }

  /** It comes up slowly, as the powder that brings it is still in the air. */
  private newGlint(key: string, plant: Phaser.GameObjects.Image): Phaser.GameObjects.Sprite | undefined {
    const { key: art, origin } = EFFECT.luckGlint
    const strip = addStripAnimation(this.scene, art, LOOP_FOREVER)
    if (!strip) return undefined
    const glint = this.scene.add
      .sprite(0, 0, art)
      .setOrigin(...origin)
      .setAlpha(0)
      // Each at its own point of the loop: a row of them never twinkles as one.
      .play({ key: art, startFrame: startFrame(key, strip.frames) })
    // Just over its plant, never over the night's light: whoever stands before the plant covers it.
    keepOver(plant, glint, 1)
    this.glints.set(key, glint)
    this.scene.tweens.add({ targets: glint, alpha: 1, delay: LUCK_GLINT.afterMs, duration: LUCK_GLINT.fadeMs })
    return glint
  }
}
