import { tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { EFFECT_POOL, type EffectArt } from '../constants/effects'
import { depthOfFoot } from '../world/depth'

const CELL_CENTRE = 0.5
const MS_PER_SECOND = 1000
/** Over the crop and the farmer standing on the same cell. */
const ABOVE_FOOT = 1

/**
 * One-shot effects where farm work lands (dust from the hoe, drops from the can, seeds, leaves): atelier strips
 * played once on a cell, from a small pool per effect so nothing is made during play.
 */
export class WorkEffects {
  private readonly pools = new Map<string, Phaser.GameObjects.Sprite[]>()
  private readonly next = new Map<string, number>()
  private readonly foot = vec2()

  constructor(private readonly scene: Phaser.Scene) {}

  /** Plays the effect on the middle of cell (u, v). A no-op if the effect's art is not exported. */
  playAt(effect: EffectArt, u: number, v: number): void {
    const pool = this.poolOf(effect)
    if (!pool) return
    const index = this.next.get(effect.key) ?? 0
    this.next.set(effect.key, (index + 1) % pool.length)
    const sprite = pool[index]!
    tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, this.foot)
    sprite
      .setPosition(this.foot.x, this.foot.y)
      .setDepth(depthOfFoot(this.foot.y) + ABOVE_FOOT)
      .setVisible(true)
      .play({ key: effect.key, repeat: 0 })
  }

  private poolOf(effect: EffectArt): Phaser.GameObjects.Sprite[] | undefined {
    const ready = this.pools.get(effect.key)
    if (ready) return ready
    if (!this.scene.textures.exists(effect.key)) return undefined
    if (!this.scene.anims.exists(effect.key)) this.addAnimation(effect.key)
    const pool = Array.from({ length: EFFECT_POOL }, () => {
      const sprite = this.scene.add
        .sprite(0, 0, effect.key)
        .setOrigin(effect.origin[0], effect.origin[1])
        .setVisible(false)
      sprite.on('animationcomplete', () => sprite.setVisible(false))
      return sprite
    })
    this.pools.set(effect.key, pool)
    return pool
  }

  /** The strip as one animation, frames in the sheet's order (atelier names them `<tag> <n>`). */
  private addAnimation(key: string): void {
    const sheet = this.scene.cache.json.get(key) as { frames: Record<string, { duration: number }> } | undefined
    if (!sheet) return
    const names = Object.keys(sheet.frames)
    const frameMs = sheet.frames[names[0]!]!.duration
    this.scene.anims.create({
      key,
      frames: names.map((frame) => ({ key, frame })),
      frameRate: MS_PER_SECOND / frameMs,
      repeat: 0,
    })
  }
}
