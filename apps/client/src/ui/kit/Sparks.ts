import type Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { iconFrame } from '../icons'

/** Where a burst starts and how it flies: an ellipse it leaves from, how far out it goes, over which angles. */
export interface SparkBurst {
  x: number
  y: number
  halfWidth: number
  halfHeight: number
  reach: number
  /** Radians, 0 = right, clockwise (screen y down). */
  fromAngle: number
  toAngle: number
  ms: number
}

/**
 * A small pool of star sparks thrown out of a shape (the level-up banner's sides, the Nível medal's rim): they fly out,
 * slow down, and fade only in their last third.
 */
export class Sparks {
  private readonly sparks: Phaser.GameObjects.Image[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    count: number,
    depth: number,
    iconId: string,
    /** Smaller sparks for a small place (the friends list's hearts). */
    scale = 1,
  ) {
    for (let i = 0; i < count; i++) {
      this.sparks.push(
        scene.add
          .image(0, 0, ICONS_KEY, iconFrame(scene, iconId))
          .setScrollFactor(0)
          .setDepth(depth)
          .setScale(scale)
          .setVisible(false),
      )
    }
  }

  /** Throws every spark, spread evenly over the burst's angles; `onDone` runs when they are gone. */
  burst(b: SparkBurst, onDone?: () => void): void {
    const fadeMs = b.ms / 3
    const steps = Math.max(1, this.sparks.length - 1)
    this.sparks.forEach((spark, i) => {
      const angle = b.fromAngle + (i / steps) * (b.toAngle - b.fromAngle)
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
      this.scene.tweens.killTweensOf(spark)
      spark
        .setPosition(Math.round(b.x + dx * b.halfWidth), Math.round(b.y + dy * b.halfHeight))
        .setAlpha(1)
        .setVisible(true)
      this.scene.tweens.add({
        targets: spark,
        x: Math.round(b.x + dx * (b.halfWidth + b.reach)),
        y: Math.round(b.y + dy * (b.halfHeight + b.reach)),
        duration: b.ms,
        ease: 'Quad.easeOut',
      })
      this.scene.tweens.add({
        targets: spark,
        alpha: 0,
        delay: b.ms - fadeMs,
        duration: fadeMs,
        onComplete: () => {
          spark.setVisible(false)
          if (i === 0) onDone?.()
        },
      })
    })
  }

  setVisible(visible: boolean): void {
    for (const spark of this.sparks) spark.setVisible(visible)
  }
}
