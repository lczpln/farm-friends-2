import { tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { EFFECT } from '../constants/effects'
import { FISH_RING_EVERY_MS } from '../constants/motion'
import { addStripAnimation, LOOP_FOREVER } from '../entities/asepriteSheet'
import { layoutWaterLife, type WaterGround } from './waterLifeLayout'

const PLAY_ONCE = 0

/**
 * The stream's life (beauty pass step 2): looping light dashes drifting downstream over its water cells, more on the
 * bank facing the sun and in the backwater, and now and then a fish's ring in the backwater. All from one effect
 * texture at one depth, so the whole stream is one batch. Nothing is made after the start.
 */
export class WaterLife {
  private readonly ring: Phaser.GameObjects.Sprite | undefined
  private readonly deep: readonly { u: number; v: number }[]

  constructor(
    private readonly scene: Phaser.Scene,
    ground: WaterGround,
    water: string,
  ) {
    const { glints, deep } = layoutWaterLife(ground, water)
    this.deep = deep
    const at = vec2()
    const glint = addStripAnimation(scene, EFFECT.waterGlint.key, LOOP_FOREVER)
    if (glint) {
      for (const { u, v, phase } of glints) {
        tileToWorld(u, v, at)
        scene.add
          .sprite(at.x, at.y, EFFECT.waterGlint.key)
          .setOrigin(...EFFECT.waterGlint.origin)
          .setDepth(DEPTH.waterLife)
          .play({ key: EFFECT.waterGlint.key, startFrame: Math.floor(phase * glint.frames) })
      }
    }
    const ring = deep.length > 0 ? addStripAnimation(scene, EFFECT.fishRing.key, PLAY_ONCE) : undefined
    this.ring = ring
      ? scene.add
          .sprite(0, 0, EFFECT.fishRing.key)
          .setOrigin(...EFFECT.fishRing.origin)
          .setDepth(DEPTH.waterLife)
          .setVisible(false)
      : undefined
    this.scheduleRing()
  }

  private scheduleRing(): void {
    const ring = this.ring
    if (!ring) return
    // A look only (no rule hangs on it), so the client's own dice are fine here.
    const wait = FISH_RING_EVERY_MS.min + Math.random() * (FISH_RING_EVERY_MS.max - FISH_RING_EVERY_MS.min)
    this.scene.time.delayedCall(wait, () => {
      const cell = this.deep[Math.floor(Math.random() * this.deep.length)]!
      const at = tileToWorld(cell.u + Math.random(), cell.v + Math.random(), vec2())
      ring.setPosition(at.x, at.y).setVisible(true).play({ key: EFFECT.fishRing.key, repeat: PLAY_ONCE })
      this.scheduleRing()
    })
  }
}
