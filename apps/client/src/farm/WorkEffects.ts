import { tileToWorld, vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { EFFECT_POOL, type EffectArt, type WorkArc } from '../constants/effects'
import type { DollPoint } from '../entities/Paperdoll'
import { depthOfFoot } from '../world/depth'

const CELL_CENTRE = 0.5
const MS_PER_SECOND = 1000
/** Over the crop and the farmer standing on the same cell. */
const ABOVE_FOOT = 1
/** A thrown piece in front of the body is drawn just over the farmer, one behind it just under. */
const FRONT_OF_BODY = 1
/** Pieces of one kind in flight at once, at most (a stream is a handful of drops). */
const FLYER_POOL = 16
const FIRST_FRAME = 0

/**
 * One-shot effects where farm work lands (dust from the hoe, drops from the can, seeds, leaves): atelier strips
 * played once on a cell, from a small pool per effect so nothing is made during play.
 */
export class WorkEffects {
  private readonly pools = new Map<string, Phaser.GameObjects.Sprite[]>()
  private readonly next = new Map<string, number>()
  private readonly foot = vec2()
  private readonly flyers = new Map<string, Phaser.GameObjects.Image[]>()
  private readonly nextFlyer = new Map<string, number>()

  constructor(private readonly scene: Phaser.Scene) {}

  /** Plays the effect on the middle of cell (u, v). A no-op if the effect's art is not exported. */
  playAt(effect: EffectArt, u: number, v: number): void {
    this.playAtPoint(effect, u + CELL_CENTRE, v + CELL_CENTRE)
  }

  /** Plays the effect on a ground point (tiles), such as the farmer's foot. A no-op if its art is not exported. */
  playAtPoint(effect: EffectArt, u: number, v: number): void {
    const pool = this.poolOf(effect)
    if (!pool) return
    const index = this.next.get(effect.key) ?? 0
    this.next.set(effect.key, (index + 1) % pool.length)
    const sprite = pool[index]!
    tileToWorld(u, v, this.foot)
    sprite
      .setPosition(this.foot.x, this.foot.y)
      .setDepth(depthOfFoot(this.foot.y) + ABOVE_FOOT)
      .setVisible(true)
      .play({ key: effect.key, repeat: 0 })
  }

  /**
   * Throws the arc's pieces from `from` (a point of the farmer's frame) onto the middle of cell (u, v), then plays
   * the effect there as the first lands. With no point (the frame has none), the effect plays at once.
   */
  throwOnto(
    arc: WorkArc,
    effect: EffectArt,
    from: DollPoint | undefined,
    bodyDepth: number,
    u: number,
    v: number,
  ): void {
    if (!from || !this.flyerPoolOf(arc.art)) {
      this.playAt(effect, u, v)
      return
    }
    tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, this.foot)
    const to = { x: this.foot.x, y: this.foot.y }
    const depth = bodyDepth + (from.front ? FRONT_OF_BODY : -FRONT_OF_BODY)
    for (let i = 0; i < arc.count; i++) {
      const flyer = this.takeFlyer(arc.art)
      flyer.setPosition(from.x, from.y).setDepth(depth).setVisible(false)
      this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        delay: i * arc.everyMs,
        duration: arc.flightMs,
        onStart: () => flyer.setVisible(true),
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0
          // a straight line with a lift that peaks halfway: a small parabola
          const rise = arc.lift * 4 * t * (1 - t)
          // the stream holds together, then parts near the cell (drops alternate sides, a little further each)
          const side = ((i % 2 === 0 ? 1 : -1) * ((i % 3) + 1)) / 3
          const part = arc.scatter * side * t * t * t
          flyer.setPosition(from.x + (to.x - from.x) * t + part, from.y + (to.y - from.y) * t - rise)
        },
        onComplete: () => {
          flyer.setVisible(false)
          if (i === 0) this.playAt(effect, u, v)
        },
      })
    }
  }

  /** The keys of the effects and thrown pieces on show now (for scripted checks). */
  shown(): string[] {
    const keys: string[] = []
    for (const [key, pool] of [...this.pools, ...this.flyers]) if (pool.some((item) => item.visible)) keys.push(key)
    return keys
  }

  private flyerPoolOf(art: EffectArt): Phaser.GameObjects.Image[] | undefined {
    const ready = this.flyers.get(art.key)
    if (ready) return ready
    if (!this.scene.textures.exists(art.key)) return undefined
    const frame = Object.keys(this.scene.textures.get(art.key).frames).find((name) => name !== '__BASE') ?? FIRST_FRAME
    const pool = Array.from({ length: FLYER_POOL }, () =>
      this.scene.add.image(0, 0, art.key, frame).setOrigin(art.origin[0], art.origin[1]).setVisible(false),
    )
    this.flyers.set(art.key, pool)
    return pool
  }

  private takeFlyer(art: EffectArt): Phaser.GameObjects.Image {
    const pool = this.flyerPoolOf(art)!
    const index = this.nextFlyer.get(art.key) ?? 0
    this.nextFlyer.set(art.key, (index + 1) % pool.length)
    return pool[index]!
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
