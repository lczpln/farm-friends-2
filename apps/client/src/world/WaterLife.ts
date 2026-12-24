import { tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { EFFECT } from '../constants/effects'
import { FISH_RING_EVERY_MS } from '../constants/motion'
import { addStripAnimation, PLAY_ONCE } from '../entities/asepriteSheet'
import { layoutWaterLife, type WaterGround } from './waterLifeLayout'

/**
 * The stream's life (beauty pass step 2) over its painted water (world/water): now and then a fish's ring in the
 * backwater, and the bank where fireflies gather. Nothing is made after the start.
 */
export class WaterLife {
  private readonly ring: Phaser.GameObjects.Sprite | undefined
  private readonly deep: readonly { u: number; v: number }[]
  /** World points over the stream's sunlit bank: fireflies gather there at night. */
  readonly bank: { x: number; y: number }[]

  constructor(
    private readonly scene: Phaser.Scene,
    ground: WaterGround,
    water: string,
  ) {
    const { bank, deep } = layoutWaterLife(ground, water)
    this.deep = deep
    this.bank = bank.map(({ u, v }) => tileToWorld(u, v, vec2()))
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
