import { tileToWorld, vec2, type Vec2, type WildSpot } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { EFFECT } from '../constants/effects'
import { ICONS_KEY } from '../constants/entry'
import { LOGS_TUMBLE_FEEL, STUMP_PULL_FEEL, TREE_FALL_FEEL, TWIGS_PICK_FEEL, WILD_HIT_FEEL } from '../constants/wilds'
import { iconFrame } from '../ui/icons'
import { depthOfFoot } from '../world/depth'
import type { WorkEffects } from './WorkEffects'

/** The ghost of a cut piece draws just over where the piece stood. */
const OVER = 0.5

/**
 * What a blow does to a wild piece on screen (Lucas 2026-12-10: the look tells what happens). The piece's own image
 * already shows what stands now (FarmWilds); what was there goes out as a ghost copy: weeds squash and vanish, a
 * felled tree tips over and crashes, a stump is wrenched out. A blow on a standing trunk shakes the tree itself.
 */
export class WildEffects {
  private readonly foot = vec2()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly effects: WorkEffects,
  ) {}

  /** A blow on a trunk that still stands: it shudders away from the farmer, chips fly and leaves drop. */
  trunkHit(image: Phaser.GameObjects.Image, spot: WildSpot, farmer: Vec2): void {
    const away = this.awayFrom(spot, farmer)
    this.scene.tweens.killTweensOf(image)
    image.setAngle(0)
    this.scene.tweens.add({
      targets: image,
      angle: { from: away * WILD_HIT_FEEL.shakeDegrees, to: 0 },
      ease: 'Elastic.easeOut',
      duration: WILD_HIT_FEEL.shakeMs,
    })
    this.effects.playAtPoint(EFFECT.chips, spot.position.x, spot.position.y)
    this.effects.playAtPoint(EFFECT.leaves, spot.position.x, spot.position.y)
  }

  /** The last blow on weeds: the clump squashes flat and is gone, blades and seed heads thrown up. */
  weedsCut(frame: string, spot: WildSpot): void {
    const ghost = this.ghost(frame, spot)
    this.scene.tweens.chain({
      targets: ghost,
      tweens: [
        { scaleY: WILD_HIT_FEEL.weedsSquashY, ease: 'Quad.easeOut', duration: WILD_HIT_FEEL.weedsSquashMs },
        {
          scaleX: WILD_HIT_FEEL.weedsPopScale,
          scaleY: WILD_HIT_FEEL.weedsPopScale,
          alpha: 0,
          ease: 'Quad.easeOut',
          duration: WILD_HIT_FEEL.weedsPopMs,
          onComplete: () => ghost.destroy(),
        },
      ],
    })
    this.effects.playAtPoint(EFFECT.weedCut, spot.position.x, spot.position.y)
  }

  /** Twigs picked up: the pile lifts toward the farmer's hands and is gone in a puff of dust. */
  twigsPicked(frame: string, spot: WildSpot, farmer: Vec2): void {
    const ghost = this.ghost(frame, spot)
    tileToWorld(farmer.x, farmer.y, this.foot)
    this.scene.tweens.add({
      targets: ghost,
      x: this.foot.x,
      y: this.foot.y - TWIGS_PICK_FEEL.handPx,
      scale: TWIGS_PICK_FEEL.scale,
      alpha: 0,
      ease: TWIGS_PICK_FEEL.ease,
      duration: TWIGS_PICK_FEEL.ms,
      onComplete: () => ghost.destroy(),
    })
    this.effects.playAtPoint(EFFECT.stepDust, spot.position.x, spot.position.y)
  }

  /**
   * The last blow on a tree: it leans while it creaks, tips over away from the farmer, slowly then fast, lands with a
   * bounce, dust and a jolt of the camera, and fades.
   */
  treeFalls(frame: string, spot: WildSpot, farmer: Vec2): void {
    const away = this.awayFrom(spot, farmer)
    const ghost = this.ghost(frame, spot)
    const fall = TREE_FALL_FEEL
    this.effects.playAtPoint(EFFECT.chips, spot.position.x, spot.position.y)
    this.scene.tweens.chain({
      targets: ghost,
      tweens: [
        { angle: away * fall.leanDegrees, ease: 'Sine.easeInOut', duration: fall.leanMs },
        { angle: away * fall.degrees, ease: fall.ease, duration: fall.ms },
        {
          angle: away * (fall.degrees - fall.bounceDegrees),
          ease: 'Sine.easeOut',
          duration: fall.bounceMs,
          yoyo: true,
          onStart: () => {
            this.scene.cameras.main.shake(fall.shakeMs, fall.shakeIntensity)
            const reach = fall.dustReachTiles * away
            this.effects.playAtPoint(EFFECT.dust, spot.position.x + reach, spot.position.y - reach)
            this.effects.playAtPoint(EFFECT.leaves, spot.position.x + reach, spot.position.y - reach)
            this.logsTumble(spot, away)
          },
        },
        { alpha: 0, duration: fall.fadeMs, onComplete: () => ghost.destroy() },
      ],
    })
  }

  /** The last blow on a stump: it is wrenched up out of the ground, tilting, and gone in a puff of earth. */
  stumpPulled(frame: string, spot: WildSpot, farmer: Vec2): void {
    const away = this.awayFrom(spot, farmer)
    const ghost = this.ghost(frame, spot)
    this.scene.tweens.add({
      targets: ghost,
      y: ghost.y - STUMP_PULL_FEEL.liftPx,
      angle: away * STUMP_PULL_FEEL.tiltDegrees,
      alpha: 0,
      ease: STUMP_PULL_FEEL.ease,
      duration: STUMP_PULL_FEEL.ms,
      onComplete: () => ghost.destroy(),
    })
    this.effects.playAtPoint(EFFECT.dust, spot.position.x, spot.position.y)
    this.effects.playAtPoint(EFFECT.chips, spot.position.x, spot.position.y)
  }

  /**
   * Logs knocked off the fallen trunk (Lucas 2026-12-10: "madeiras caindo"): each hops out along the fall, spinning,
   * bounces once on the grass and fades; the real wood flies to the bag on the server's answer.
   */
  private logsTumble(spot: WildSpot, away: number): void {
    const feel = LOGS_TUMBLE_FEEL
    const frame = iconFrame(this.scene, feel.iconId)
    for (let i = 0; i < feel.count; i++) {
      const reach = (feel.reachTiles[0] + ((feel.reachTiles[1] - feel.reachTiles[0]) * i) / (feel.count - 1)) * away
      tileToWorld(spot.position.x, spot.position.y, this.foot)
      const from = { x: this.foot.x, y: this.foot.y }
      tileToWorld(spot.position.x + reach, spot.position.y - reach * feel.spread[i % feel.spread.length]!, this.foot)
      const to = { x: this.foot.x, y: this.foot.y }
      const log = this.scene.add.image(from.x, from.y, ICONS_KEY, frame).setOrigin(0.5, 0.8)
      log.setDepth(depthOfFoot(to.y) + OVER)
      const hop = { t: 0 }
      this.scene.tweens.add({
        targets: hop,
        t: 1,
        delay: i * feel.staggerMs,
        duration: feel.hopMs,
        ease: 'Linear',
        onUpdate: () => {
          const lift = Math.sin(hop.t * Math.PI) * feel.hopPx
          log.setPosition(
            Math.round(from.x + (to.x - from.x) * hop.t),
            Math.round(from.y + (to.y - from.y) * hop.t - lift),
          )
          log.setAngle(away * feel.spinDegrees * hop.t)
        },
        onComplete: () =>
          this.scene.tweens.add({
            targets: log,
            y: log.y - feel.bouncePx,
            duration: feel.bounceMs,
            yoyo: true,
            ease: 'Sine.easeOut',
            onComplete: () =>
              this.scene.tweens.add({
                targets: log,
                alpha: 0,
                delay: feel.restMs,
                duration: feel.fadeMs,
                onComplete: () => log.destroy(),
              }),
          }),
      })
    }
  }

  /** A copy of what stood on the spot, on top of the piece's own image (which already shows what stands now). */
  private ghost(frame: string, spot: WildSpot): Phaser.GameObjects.Image {
    tileToWorld(spot.position.x, spot.position.y, this.foot)
    return this.scene.add
      .image(this.foot.x, this.foot.y, PIECES_ATLAS_KEY, frame)
      .setDepth(depthOfFoot(this.foot.y) + OVER)
  }

  /** +1 when the farmer stands left of the piece on screen (it leans and falls right), else -1. */
  private awayFrom(spot: WildSpot, farmer: Vec2): number {
    const screenDx = spot.position.x - spot.position.y - (farmer.x - farmer.y)
    return screenDx >= 0 ? 1 : -1
  }
}
