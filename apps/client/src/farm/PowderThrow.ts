import { tileToWorld, vec2, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { HAND_POINT } from '../constants/character'
import { EFFECT } from '../constants/effects'
import { LUCK_POWDER } from '../constants/luck'
import { FARMER_BODY_HEIGHT_PX, FARMER_BODY_WIDTH_PX } from '../constants/render'
import { addStripAnimation, stripFrameNames } from '../entities/asepriteSheet'
import type { DollPoint } from '../entities/Paperdoll'
import { depthOfFoot } from '../world/depth'
import { estufaOf } from './plotSpace'
import { grainAt, powderGrains } from './powderFlight'
import { glowingDepth } from './WorkEffects'

const CELL_CENTRE = 0.5

/** Whoever throws, as drawn. */
export interface PowderThrower {
  sprite: { x: number; y: number; depth: number; scaleX: number }
  pointOf(name: string): DollPoint | undefined
}

/**
 * The good luck powder (#359) in the air: a fan of fine grains goes from the hands to the plant, low, and as it lands
 * a few gold twinkles go off round it, one after another. It gives light of its own, so it is drawn over the night;
 * what passes behind whoever threw it is left out there, as no depth can put it behind them.
 */
export class PowderThrow {
  constructor(private readonly scene: Phaser.Scene) {}

  /** Throws it on the plant of cell (u, v). A no-op if its art is not exported. */
  throwOn(thrower: PowderThrower, u: number, v: number): void {
    const { scene } = this
    const scale = estufaOf(scene)?.scale ?? 1
    const foot = tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, vec2())
    const plant = vec2(foot.x * scale, (foot.y - LUCK_POWDER.plantHeight) * scale)
    const hands = thrower.pointOf(HAND_POINT)
    const covers = coverOf(thrower, depthOfFoot(foot.y * scale))
    if (hands)
      this.fly(hands, plant, scale, (at, share) => covers(at) && !(hands.front && share < LUCK_POWDER.inFrontShare))
    LUCK_POWDER.twinkles.places.forEach(([x, y], i) => {
      const at = vec2(plant.x + x * scale, plant.y + y * scale)
      if (covers(at)) return
      scene.time.delayedCall(LUCK_POWDER.flightMs + i * LUCK_POWDER.twinkles.everyMs, () => this.twinkle(at, scale))
    })
  }

  private fly(from: Vec2, to: Vec2, scale: number, isHidden: (at: Vec2, share: number) => boolean): void {
    const { scene } = this
    const { luckPinch } = EFFECT
    const frames = stripFrameNames(scene, luckPinch.key)
    if (!frames.length) return
    const grains = powderGrains().map((grain, i) => ({
      grain,
      image: scene.add
        .image(from.x, from.y, luckPinch.key, frames[i % LUCK_POWDER.kinds])
        .setOrigin(...luckPinch.origin)
        .setScale(scale)
        .setDepth(glowingDepth(luckPinch, 0))
        .setVisible(false),
    }))
    const lastsMs = Math.max(...grains.map(({ grain }) => grain.goneMs))
    scene.tweens.addCounter({
      from: 0,
      to: lastsMs,
      duration: lastsMs,
      onUpdate: (tween) => {
        const ms = tween.getValue() ?? 0
        for (const { grain, image } of grains) {
          const at = grainAt(grain, from, to, ms)
          const isShown = at !== undefined && !isHidden(at, (ms - grain.leavesMs) / LUCK_POWDER.flightMs)
          image.setVisible(isShown)
          if (isShown) image.setPosition(at.x, at.y)
        }
      },
      onComplete: () => grains.forEach(({ image }) => image.destroy()),
    })
  }

  private twinkle({ x, y }: Vec2, scale: number): void {
    const { luckDust } = EFFECT
    if (!addStripAnimation(this.scene, luckDust.key)) return
    const star = this.scene.add
      .sprite(x, y, luckDust.key)
      .setOrigin(...luckDust.origin)
      .setScale(scale)
      .setDepth(glowingDepth(luckDust, 0))
      .play({ key: luckDust.key, repeat: 0 })
    star.once('animationcomplete', () => star.destroy())
  }
}

/** Says which points (world px) of what stands at `plantDepth` the thrower's body covers: none when it is in front. */
function coverOf({ sprite }: PowderThrower, plantDepth: number): (at: Vec2) => boolean {
  if (plantDepth >= sprite.depth) return () => false
  const halfWidth = (FARMER_BODY_WIDTH_PX / 2) * Math.abs(sprite.scaleX)
  const height = FARMER_BODY_HEIGHT_PX * Math.abs(sprite.scaleX)
  const { x, y } = sprite
  return (at) => Math.abs(at.x - x) <= halfWidth && at.y <= y && at.y >= y - height
}
