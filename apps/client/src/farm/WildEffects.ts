import { tileToWorld, vec2, worldToTile, type Facing, type Vec2, type WildSpot } from '@ff2/shared'
import Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { EFFECT } from '../constants/effects'
import { ICONS_KEY } from '../constants/entry'
import {
  LOGS_TUMBLE_FEEL,
  ROCAR_MIRRORED,
  ROCK_BREAK_FEEL,
  ROCK_HIT_FEEL,
  SLASH_FEEL,
  CROWN_FROM_TOP,
  FALLEN_TRUNK_POINTS,
  STORM_FALL_FEEL,
  STUMP_PULL_FEEL,
  TREE_FALL_FEEL,
  TRUNK_SPLIT_FEEL,
  TWIGS_PICK_FEEL,
  WEEDS_CUT_FEEL,
  TREE_GROW_FEEL,
  WILD_APPEAR_FEEL,
  type AppearPuffs,
  type GrowPop,
  WILD_HIT_FEEL,
} from '../constants/wilds'
import { iconFrame } from '../ui/icons'
import { depthOfFoot } from '../world/depth'
import { treeLook } from '../world/pieceName'
import type { TippingShadow } from '../world/TippingShadow'
import { shiverAngle } from './shiver'
import { SlashArc } from './SlashArc'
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
  /** The shiver running on each struck tree, so the next blow restarts it. */
  private readonly shivers = new Map<Phaser.GameObjects.Image, Phaser.Tweens.Tween>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly effects: WorkEffects,
    /** Shakes a few leaves loose from a struck tree's crown (FallingLeaves.shakeLoose). */
    private readonly shakeLeavesLoose: (tree: Phaser.GameObjects.Image) => void,
    /** The image on a wild spot, whose tint (the farm's biome) every copy of what stood there takes. */
    private readonly imageOf: (pieceId: number) => Phaser.GameObjects.Image | undefined = () => undefined,
  ) {}

  /** A wild thing grows while the farm is on screen (#147): it pops up from its foot, rocks in puffs of dust. */
  appear(image: Phaser.GameObjects.Image, foot: Vec2, frame: string): void {
    const puffs = WILD_APPEAR_FEEL.puffsByFrame[frame]
    this.pop(image, foot, WILD_APPEAR_FEEL, puffs === undefined ? WILD_APPEAR_FEEL.puffs : puffs)
  }

  /** A stump's sapling became its tree on screen (#149): it swells to its new crown in bigger dust, leaves shaken loose. */
  treeGrew(image: Phaser.GameObjects.Image, foot: Vec2): void {
    this.pop(image, foot, TREE_GROW_FEEL.pop, TREE_GROW_FEEL.puffs)
    for (let i = 0; i < TREE_GROW_FEEL.leafShakes; i++) this.shakeLeavesLoose(image)
  }

  private pop(image: Phaser.GameObjects.Image, foot: Vec2, feel: GrowPop, puffs: AppearPuffs | null): void {
    image.setScale(feel.fromScale)
    this.scene.tweens.add({ targets: image, scale: 1, duration: feel.ms, ease: feel.ease })
    if (puffs === null) return
    const { effect, count, spreadTiles, scale } = puffs
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2
      const u = foot.x + Math.cos(angle) * spreadTiles
      const v = foot.y + Math.sin(angle) * spreadTiles
      this.effects.playAtPoint(effect, u, v, scale)
    }
  }

  /** A blow on a trunk that still stands: it shivers away from the farmer, chips fly and leaves shake loose. */
  trunkHit(image: Phaser.GameObjects.Image, spot: WildSpot, farmer: Vec2): void {
    const away = this.awayFrom(spot, farmer)
    this.shivers.get(image)?.stop()
    image.setAngle(0)
    const shiver = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: WILD_HIT_FEEL.shakeMs,
      onUpdate: (tween) => image.setAngle(shiverAngle(tween.getValue() ?? 1, away)),
      onStop: () => image.setAngle(0),
      onComplete: () => {
        image.setAngle(0)
        this.shivers.delete(image)
      },
    })
    this.shivers.set(image, shiver)
    this.shakeLeavesLoose(image)
    this.scene.cameras.main.shake(WILD_HIT_FEEL.cameraShakeMs, WILD_HIT_FEEL.cameraShakeIntensity)
    const toward = this.toward(spot, farmer, WILD_HIT_FEEL.chipsTowardTiles)
    this.effects.playAtPoint(EFFECT.chips, toward.x, toward.y)
    this.effects.playAtPoint(EFFECT.leaves, spot.position.x, spot.position.y)
  }

  /** The struck tree stands still again (felled: its stump must not go on shivering). */
  stopShiver(image: Phaser.GameObjects.Image): void {
    this.shivers.get(image)?.stop()
    this.shivers.delete(image)
  }

  /**
   * A blow on a rock that still stands (Lucas 2026-12-11), on the farm and in the mine alike (Lucas 2026-12-18): it jolts
   * squat on the bite and springs back, the camera knocks, and stone chips with a spark
   * burst on the side the blow came from.
   */
  rockHit(image: Phaser.GameObjects.Image, spot: WildSpot, farmer: Vec2): void {
    const feel = ROCK_HIT_FEEL
    this.scene.tweens.killTweensOf(image)
    image.setScale(feel.stretchX, feel.squashY)
    this.scene.tweens.add({ targets: image, scaleX: 1, scaleY: 1, ease: 'Back.easeOut', duration: feel.squashMs })
    this.scene.cameras.main.shake(feel.cameraShakeMs, feel.cameraShakeIntensity)
    const toward = this.toward(spot, farmer, feel.chipsTowardTiles)
    this.effects.playAtPoint(EFFECT.stoneChips, toward.x, toward.y)
  }

  /**
   * The last blow on a rock: it swells and bursts in rock dust, chips and a jolt of the camera, and is gone. Its
   * stones come out on the server's answer (rockStones).
   */
  rockBursts(frame: string, spot: WildSpot, farmer: Vec2): void {
    const feel = ROCK_BREAK_FEEL
    const ghost = this.ghost(frame, spot)
    this.scene.tweens.add({
      targets: ghost,
      scale: feel.swellScale,
      alpha: 0,
      ease: 'Quad.easeOut',
      duration: feel.burstMs,
      onComplete: () => ghost.destroy(),
    })
    this.scene.cameras.main.shake(feel.shakeMs, feel.shakeIntensity)
    this.effects.playAtPoint(EFFECT.dust, spot.position.x, spot.position.y)
    this.effects.playAtPoint(EFFECT.stoneChips, spot.position.x, spot.position.y)
    const toward = this.toward(spot, farmer, ROCK_HIT_FEEL.chipsTowardTiles)
    this.effects.playAtPoint(EFFECT.stoneChips, toward.x, toward.y)
  }

  /**
   * A broken rock's stones (Lucas 2026-12-11: as many as go into the bag): one per pedra the server gave hops out of
   * where the rock stood, fanned round the side away from the farmer, spinning, bounces, rests a beat; then
   * `settled` gets where it lies (world px) and the stone is gone, to fly on as the bag's icon.
   */
  rockStones(spot: WildSpot, farmer: Vec2, count: number, settled: (at: Vec2) => void): void {
    const feel = ROCK_BREAK_FEEL
    const frame = iconFrame(this.scene, feel.iconId)
    // The fan's middle points from the farmer through the rock, so no stone lands on him.
    const middle = Math.atan2(spot.position.y - farmer.y, spot.position.x - farmer.x)
    const from = this.footOf(spot)
    for (let i = 0; i < count; i++) {
      const share = count > 1 ? i / (count - 1) : 0.5
      const angle = middle + (share - 0.5) * feel.fanRadians
      const reach = feel.reachTiles[i % 2]!
      tileToWorld(spot.position.x + Math.cos(angle) * reach, spot.position.y + Math.sin(angle) * reach, this.foot)
      const to = { x: this.foot.x, y: this.foot.y }
      const stone = this.scene.add
        .image(from.x, from.y, ICONS_KEY, frame)
        .setOrigin(0.5, 0.8)
        .setScale(feel.stoneScale)
        .setDepth(depthOfFoot(to.y) + OVER)
      const spin = (to.x >= from.x ? 1 : -1) * feel.spinDegrees
      const hop = { t: 0 }
      this.scene.tweens.add({
        targets: hop,
        t: 1,
        delay: i * feel.staggerMs,
        duration: feel.hopMs,
        ease: 'Linear',
        onUpdate: () => {
          const lift = Math.sin(hop.t * Math.PI) * feel.hopPx
          stone.setPosition(
            Math.round(from.x + (to.x - from.x) * hop.t),
            Math.round(from.y + (to.y - from.y) * hop.t - lift),
          )
          stone.setAngle(spin * hop.t)
        },
        onComplete: () =>
          this.scene.tweens.add({
            targets: stone,
            y: stone.y - feel.bouncePx,
            duration: feel.bounceMs,
            yoyo: true,
            ease: 'Sine.easeOut',
            onComplete: () =>
              this.scene.time.delayedCall(feel.restMs, () => {
                settled(vec2(stone.x, stone.y))
                stone.destroy()
              }),
          }),
      })
    }
  }

  /**
   * The last blow on weeds (Lucas 2026-12-10: a sword cut): a bright crescent sweeps round the farmer through the
   * clump, its top is thrown off along the stroke turning over, blades spray, and a stubble stays a moment.
   */
  weedsCut(frame: string, spot: WildSpot, farmer: Vec2, facing: Facing): Vec2 {
    // The blade comes down on the far side of the farmer from the clump and sweeps across to it (the rocar cycle);
    // a mirrored view swings the other way.
    const mirrored = ROCAR_MIRRORED.includes(facing) ? -1 : 1
    const side = -this.awayFrom(spot, farmer) * mirrored
    tileToWorld(farmer.x, farmer.y, this.foot)
    const overFarmer = depthOfFoot(Math.max(this.foot.y, this.footOf(spot).y)) + OVER
    const slash = new SlashArc(this.scene, farmer, spot.position, side, overFarmer)
    slash.play()
    this.scene.cameras.main.shake(SLASH_FEEL.shakeMs, SLASH_FEEL.shakeIntensity)

    const feel = WEEDS_CUT_FEEL
    const stubble = this.ghost(frame, spot)
    const top = this.ghost(frame, spot)
    const height = stubble.frame.height
    const cutAt = Math.round(height * (1 - feel.stubbleShare))
    stubble.setCrop(0, cutAt, stubble.frame.width, height - cutAt)
    top.setCrop(0, 0, top.frame.width, cutAt)
    this.scene.tweens.add({
      targets: stubble,
      alpha: 0,
      delay: feel.stubbleRestMs,
      duration: feel.stubbleFadeMs,
      onComplete: () => stubble.destroy(),
    })

    // The top is flung sideways on the screen, away from the farmer, and lands on the ground no higher than his
    // feet (critic r6): seen from any side it never lies over his head like a straw hat.
    const away = this.awayFrom(spot, farmer)
    const clump = this.footOf(spot)
    const land = this.landing(clump, tileToWorld(farmer.x, farmer.y, vec2()), away)
    // It turns about its cut edge, which drops onto the ground at the landing point: lying there, it never rises
    // over the farmer. (Turning about the foot, below the cut, swung it high and far.)
    const edgeY = top.y - top.displayOriginY + cutAt
    top.setOrigin(top.originX, cutAt / height).setPosition(top.x, edgeY)
    const from = { x: top.x, y: top.y }
    const hop = { t: 0 }
    top.setDepth(depthOfFoot(land.y) + OVER)
    this.scene.tweens.add({
      targets: hop,
      t: 1,
      duration: feel.throwMs,
      ease: 'Sine.easeIn',
      onUpdate: () => {
        const lift = Math.sin(hop.t * Math.PI) * feel.throwHopPx
        top.setPosition(
          Math.round(from.x + (land.x - from.x) * hop.t),
          Math.round(from.y + (land.y - from.y) * hop.t - lift),
        )
        top.setAngle(away * feel.throwSpinDegrees * hop.t)
      },
      onComplete: () =>
        this.scene.tweens.add({
          targets: top,
          alpha: 0,
          delay: feel.restMs,
          duration: feel.throwFadeMs,
          onComplete: () => top.destroy(),
        }),
    })
    this.looseBlades(clump, away, top.depth)
    this.effects.playAtPoint(EFFECT.weedCut, spot.position.x, spot.position.y)
    return land
  }

  /**
   * Where a cut top lands (world px): beside the clump on the side away from the farmer, far enough out that what
   * rises from it (the capim) is not lifted over his head, and never higher on the screen than his feet.
   */
  private landing(clump: Vec2, farmer: Vec2, away: number): Vec2 {
    const feel = WEEDS_CUT_FEEL
    const out = Math.max(Math.abs(clump.x - farmer.x) + feel.throwSidePx, feel.throwClearPx)
    return vec2(Math.round(farmer.x + away * out), Math.round(Math.max(clump.y, farmer.y) + feel.throwDropPx))
  }

  /** A few loose blades, in the arc's colours, flung sideways from the cut (away from the farmer), spinning down. */
  private looseBlades(start: Vec2, away: number, depth: number): void {
    const feel = WEEDS_CUT_FEEL
    for (let i = 0; i < feel.bladeCount; i++) {
      const share = feel.bladeCount > 1 ? i / (feel.bladeCount - 1) : 0.5
      const angle = (share - 0.5) * feel.bladeSpread
      const reach = feel.bladeReachPx[0] + (feel.bladeReachPx[1] - feel.bladeReachPx[0]) * share
      // Ground is 2:1 on the screen: a blade that flies toward or away from the camera goes half as far up or down.
      const land = vec2(start.x + away * Math.cos(angle) * reach, start.y + (Math.sin(angle) * reach) / 2)
      const colour = i % 2 === 0 ? SLASH_FEEL.coreColour : SLASH_FEEL.glowColour
      const blade = this.scene.add
        .rectangle(start.x, start.y, feel.bladeSizePx[0], feel.bladeSizePx[1], colour)
        .setDepth(depth)
      const hop = { t: 0 }
      const lift = feel.bladeHopPx * (0.6 + 0.4 * share)
      this.scene.tweens.add({
        targets: hop,
        t: 1,
        duration: feel.bladeMs,
        ease: 'Sine.easeOut',
        onUpdate: () => {
          blade.setPosition(
            Math.round(start.x + (land.x - start.x) * hop.t),
            Math.round(
              start.y + (land.y - start.y) * hop.t - Math.sin(hop.t * Math.PI) * lift - feel.bladeHopPx * (1 - hop.t),
            ),
          )
          blade.setAngle(feel.bladeSpinDegrees * hop.t * (i % 2 === 0 ? 1 : -1))
          blade.setAlpha(1 - hop.t * hop.t)
        },
        onComplete: () => blade.destroy(),
      })
    }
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
   * bounce, dust and a jolt of the camera, and fades; the `shadow` it cast goes down with it. Returns the side it falls
   * to (+1 right on the screen), where its logs will tumble.
   */
  treeFalls(frame: string, spot: WildSpot, farmer: Vec2, shadow?: TippingShadow): number {
    const away = this.awayFrom(spot, farmer)
    const ghost = this.ghost(treeLook(frame, spot.id), spot)
    shadow?.follow(ghost)
    const fall = TREE_FALL_FEEL
    this.effects.playAtPoint(EFFECT.chips, spot.position.x, spot.position.y)
    this.scene.tweens.chain({
      targets: ghost,
      tweens: [
        { angle: away * fall.leanDegrees, ease: fall.leanEase, duration: fall.leanMs },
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
          },
        },
        { alpha: 0, duration: fall.fadeMs, onComplete: () => ghost.destroy() },
      ],
    })
    return away
  }

  /**
   * A storm blew a big tree down on screen (#305): a copy of the standing tree tips over at its root the way the trunk
   * lies (+1 right on the screen), slowly then fast, while the trunk's own image waits hidden; when it lands the trunk
   * shows, dust and leaves rise along it and the camera jolts. `landed` runs then (the thud). `shadow`: the standing
   * tree's, which goes down with it.
   */
  stormTreeFalls(
    frame: string,
    spot: WildSpot,
    root: Vec2,
    trunk: Phaser.GameObjects.Image,
    shadow: TippingShadow | undefined,
    landed: () => void,
  ): void {
    const feel = STORM_FALL_FEEL
    const ghost = this.ghost(treeLook(frame, spot.id), spot, root).setDepth(trunk.depth)
    shadow?.follow(ghost)
    const points = FALLEN_TRUNK_POINTS[trunk.frame.name]
    // The copy's foot slides onto the trunk's base and it turns about it to point at the trunk's crown (world px),
    // shortening to reach exactly there, so the trunk takes over with no jump.
    const base = points ? { x: trunk.x + points.base.x, y: trunk.y + points.base.y } : { x: ghost.x, y: ghost.y }
    const crown = points ? { x: trunk.x + points.crown.x, y: trunk.y + points.crown.y } : base
    const reach = { x: crown.x - base.x, y: crown.y - base.y }
    const height = (ghost.frame.pivotY - CROWN_FROM_TOP) * ghost.frame.realHeight
    trunk.setAlpha(0)
    this.scene.tweens.add({
      targets: ghost,
      x: base.x,
      y: base.y,
      angle: Phaser.Math.RadToDeg(Math.atan2(reach.x, -reach.y)),
      scaleY: Math.hypot(reach.x, reach.y) / height,
      ease: feel.ease,
      duration: feel.ms,
      onComplete: () => {
        this.scene.tweens.add({ targets: trunk, alpha: 1, duration: feel.fadeMs })
        this.scene.tweens.add({ targets: ghost, alpha: 0, duration: feel.fadeMs, onComplete: () => ghost.destroy() })
        this.scene.tweens.add({ targets: trunk, y: trunk.y - feel.knockPx, duration: feel.knockMs, yoyo: true })
        this.scene.cameras.main.shake(feel.shakeMs, feel.shakeIntensity)
        const along = (share: number): Vec2 => worldToTile(base.x + reach.x * share, base.y + reach.y * share, vec2())
        for (const share of feel.dustAlong) {
          const at = along(share)
          this.effects.playAtPoint(EFFECT.dust, at.x, at.y, feel.dustScale)
        }
        for (const share of feel.leavesAlong) {
          const at = along(share)
          this.effects.playAtPoint(EFFECT.leaves, at.x, at.y)
        }
        landed()
      },
    })
  }

  /** The last blow on a storm's trunk lying with its foot at `foot` (#305): a copy of it swells a little and fades in chips and dust. */
  trunkSplits(frame: string, spot: WildSpot, foot: Vec2): void {
    const ghost = this.ghost(frame, spot, foot)
    this.scene.tweens.add({
      targets: ghost,
      scaleX: TRUNK_SPLIT_FEEL.scaleX,
      scaleY: TRUNK_SPLIT_FEEL.scaleY,
      ease: TRUNK_SPLIT_FEEL.ease,
      duration: TRUNK_SPLIT_FEEL.ms,
      onComplete: () => ghost.destroy(),
    })
    this.effects.playAtPoint(EFFECT.chips, foot.x, foot.y)
    this.effects.playAtPoint(EFFECT.dust, foot.x, foot.y)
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
   * The fallen trunk breaks into `count` logs, the wood the server gave (Lucas 2026-12-10: "madeiras caindo";
   * 2026-12-11: as many as go into the bag): each hops out along the fall, spinning, bounces once on the grass and
   * rests a beat; then `settled` gets where it lies (world px) and the log is gone, to fly on as the bag's icon.
   */
  logsTumble(spot: WildSpot, away: number, count: number, settled: (at: Vec2) => void): void {
    const feel = LOGS_TUMBLE_FEEL
    const frame = iconFrame(this.scene, feel.iconId)
    for (let i = 0; i < count; i++) {
      const share = count > 1 ? i / (count - 1) : 0.5
      const reach = (feel.reachTiles[0] + (feel.reachTiles[1] - feel.reachTiles[0]) * share) * away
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
              this.scene.time.delayedCall(feel.restMs, () => {
                settled(vec2(log.x, log.y))
                log.destroy()
              }),
          }),
      })
    }
  }

  /** A point this far (tiles) from the piece's foot toward the farmer: where a blow's chips burst. */
  private toward(spot: WildSpot, farmer: Vec2, tiles: number): Vec2 {
    const dx = farmer.x - spot.position.x
    const dy = farmer.y - spot.position.y
    const length = Math.hypot(dx, dy) || 1
    return vec2(spot.position.x + (dx / length) * tiles, spot.position.y + (dy / length) * tiles)
  }

  private footOf(spot: WildSpot): Vec2 {
    return tileToWorld(spot.position.x, spot.position.y, vec2())
  }

  /** A copy of what stood on the spot, on top of the piece's own image (which already shows what stands now) and as tinted. */
  private ghost(frame: string, spot: WildSpot, foot = spot.position): Phaser.GameObjects.Image {
    tileToWorld(foot.x, foot.y, this.foot)
    return this.scene.add
      .image(this.foot.x, this.foot.y, PIECES_ATLAS_KEY, frame)
      .setDepth(depthOfFoot(this.foot.y) + OVER)
      .setTint(this.imageOf(spot.id)?.tint)
  }

  /** +1 when the farmer stands left of the piece on screen (it leans and falls right), else -1. */
  private awayFrom(spot: WildSpot, farmer: Vec2): number {
    const screenDx = spot.position.x - spot.position.y - (farmer.x - farmer.y)
    return screenDx >= 0 ? 1 : -1
  }
}
