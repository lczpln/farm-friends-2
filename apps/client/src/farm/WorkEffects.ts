import { estufaOf } from './plotSpace'
import { tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { EFFECT, EFFECT_POOL, type EffectArt, type WorkArc } from '../constants/effects'
import { LIGHT_MAP_DEPTH, NIGHT_EFFECT_OVER_MAP } from '../constants/lighting'
import { addStripAnimation } from '../entities/asepriteSheet'
import type { DollPoint } from '../entities/Paperdoll'
import { depthOfFoot } from '../world/depth'

const CELL_CENTRE = 0.5
/** Where an effect is drawn: over the hour's light when it gives light of its own. */
export const glowingDepth = ({ glows }: EffectArt, depth: number): number =>
  glows ? Math.max(depth, LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP) : depth
/** Over the crop and the farmer standing on the same cell. */
const ABOVE_FOOT = 1
/** A thrown piece in front of the body is drawn just over the farmer, one behind it just under. */
const FRONT_OF_BODY = 1
/** Pieces of one kind in flight at once, at most (a stream is a handful of drops). */
const FLYER_POOL = 16
const FIRST_FRAME = 0

/** Mirrors the effect about its own ground point: Phaser mirrors a picture inside its frame, wherever its origin is. */
function turn(sprite: Phaser.GameObjects.Sprite, effect: EffectArt, isMirrored: boolean): Phaser.GameObjects.Sprite {
  const [x, y] = effect.origin
  return sprite.setOrigin(isMirrored ? 1 - x : x, y).setFlipX(isMirrored)
}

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
    this.playAtPoint(effect, u + CELL_CENTRE, v + CELL_CENTRE, 1, true)
  }

  /** Plays the effect on a ground point (tiles), such as the farmer's foot. A no-op if its art is not exported. */
  playAtPoint(effect: EffectArt, u: number, v: number, scale = 1, plot = false): void {
    const sprite = this.take(effect)
    if (!sprite) return
    tileToWorld(u, v, this.foot)
    const room = plot ? estufaOf(this.scene) : undefined
    const factor = room?.scale ?? 1
    turn(sprite, effect, false)
      .setPosition(this.foot.x * factor, this.foot.y * factor)
      .setScale(scale * factor)
      .setDepth(glowingDepth(effect, room ? room.depth + 11 + this.foot.y : depthOfFoot(this.foot.y) + ABOVE_FOOT))
      .setVisible(true)
      .play({ key: effect.key, repeat: 0 })
  }

  /**
   * Plays the effect in the air, its ground point at `at` (world px), drawn at `depth` and from a later frame of its
   * strip when it must be open at once, mirrored if it flies the other way.
   */
  burst(effect: EffectArt, at: Vec2, look: { depth: number; fromFrame: number; flipX: boolean }): void {
    const sprite = this.take(effect)
    if (!sprite) return
    turn(sprite, effect, look.flipX)
      .setPosition(Math.round(at.x), Math.round(at.y))
      .setScale(1)
      .setDepth(look.depth)
      .setVisible(true)
      .play({ key: effect.key, repeat: 0, startFrame: look.fromFrame })
  }

  /** The next sprite of the effect's pool; undefined if its art is not exported. */
  private take(effect: EffectArt): Phaser.GameObjects.Sprite | undefined {
    const pool = this.poolOf(effect)
    if (!pool) return undefined
    const index = this.next.get(effect.key) ?? 0
    this.next.set(effect.key, (index + 1) % pool.length)
    return pool[index]
  }

  /**
   * Plays the effect on each cell, one after another from the first (an area's centre) out, `stepMs` apart (#401);
   * `onEach` runs as each lands (its sound).
   */
  playAcross(effect: EffectArt, cells: readonly { u: number; v: number }[], stepMs: number, onEach?: () => void): void {
    cells.forEach((cell, i) => {
      const land = () => {
        this.playAt(effect, cell.u, cell.v)
        onEach?.()
      }
      if (i === 0) land()
      else this.scene.time.delayedCall(i * stepMs, land)
    })
  }

  /** Plays the effect in somebody's hands for `ms`: `hands` says where they are as they are drawn, none ends it. */
  holdIn(effect: EffectArt, hands: () => DollPoint | undefined, bodyDepth: () => number, ms: number): void {
    const sprite = this.take(effect)
    if (!sprite) return
    const follow = () => {
      const at = hands()
      if (at) sprite.setPosition(at.x, at.y).setDepth(glowingDepth(effect, bodyDepth() + FRONT_OF_BODY))
      sprite.setVisible(at?.front === true)
    }
    turn(sprite, effect, false).setScale(1).play({ key: effect.key, repeat: 0 })
    follow()
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      onUpdate: follow,
      onComplete: () => sprite.setVisible(false),
    })
  }

  /** Shakes the view by about `px` screen art px (a big swing landing, #401). */
  shake(px: number, ms: number): void {
    const camera = this.scene.cameras.main
    if (px > 0 && camera.width > 0) camera.shake(ms, px / camera.width)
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
    destination?: { x: number; y: number },
  ): void {
    if (!from || !this.flyerPoolOf(arc.art)) {
      this.playAt(effect, u, v)
      return
    }
    tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, this.foot)
    const scale = destination ? 1 : (estufaOf(this.scene)?.scale ?? 1)
    const to = destination ?? { x: this.foot.x * scale, y: (this.foot.y - (arc.over ?? 0)) * scale }
    const depth = glowingDepth(arc.art, bodyDepth + (from.front ? FRONT_OF_BODY : -FRONT_OF_BODY))
    for (let i = 0; i < arc.count; i++) {
      const flyer = this.takeFlyer(arc.art)
      flyer.setPosition(from.x, from.y).setScale(scale).setDepth(depth).setVisible(false)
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
          if (i === 0 && !destination) this.playAt(effect, u, v)
        },
      })
    }
  }

  /**
   * A few drops of `art` leap from a ground point (tiles, `lift` world px above it) and fall back, fanned out
   * sideways: a splash that reads against stone and grass, not only over dark water.
   */
  spray(
    art: EffectArt,
    u: number,
    v: number,
    lift: number,
    look: { count: number; rise: number; spread: number; fall: number; ms: number; everyMs: number },
  ): void {
    if (!this.flyerPoolOf(art)) return
    tileToWorld(u, v, this.foot)
    const x = this.foot.x
    const y = this.foot.y - lift
    const depth = depthOfFoot(this.foot.y) + ABOVE_FOOT
    for (let i = 0; i < look.count; i++) {
      const flyer = this.takeFlyer(art)
      const side = look.count > 1 ? (i / (look.count - 1)) * 2 - 1 : 0
      // the middle drops leap highest
      const rise = look.rise * (1 - Math.abs(side) / 3)
      flyer.setPosition(x, y).setScale(1).setDepth(depth).setVisible(false)
      this.scene.tweens.addCounter({
        from: 0,
        to: 1,
        delay: i * look.everyMs,
        duration: look.ms,
        onStart: () => flyer.setVisible(true),
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0
          flyer.setPosition(
            Math.round(x + look.spread * side * t),
            Math.round(y - rise * 4 * t * (1 - t) + look.fall * t * t),
          )
        },
        onComplete: () => flyer.setVisible(false),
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
    const pool = this.pools.get(effect.key) ?? []
    if (!pool.length) {
      if (!this.scene.textures.exists(effect.key)) return undefined
      addStripAnimation(this.scene, effect.key)
      this.pools.set(effect.key, pool)
    } else {
      // Grow only for a burst of concurrent splashes, e.g. six outlets on the bica.
      if (effect !== EFFECT.splash || pool.length >= 36 || !pool.every((sprite) => sprite.visible)) return pool
      this.next.set(effect.key, pool.length)
    }
    for (let i = 0; i < EFFECT_POOL; i++) {
      const sprite = this.scene.add
        .sprite(0, 0, effect.key)
        .setOrigin(effect.origin[0], effect.origin[1])
        .setVisible(false)
      sprite.on('animationcomplete', () => sprite.setVisible(false))
      pool.push(sprite)
    }
    return pool
  }
}
