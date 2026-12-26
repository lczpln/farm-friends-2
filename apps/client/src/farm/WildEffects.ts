import { tileToWorld, vec2, type Facing, type Vec2, type WildSpot } from '@ff2/shared'
import type Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { ICONS_KEY } from '../constants/entry'
import {
  ROCAR_MIRRORED,
  ROCK_BREAK_FEEL,
  ROCK_HIT_FEEL,
  SLASH_FEEL,
  TWIGS_PICK_FEEL,
  WEEDS_CUT_FEEL,
  TREE_GROW_FEEL,
  WILD_APPEAR_FEEL,
  type AppearPuffs,
  type GrowPop,
} from '../constants/wilds'
import { iconFrame } from '../ui/icons'
import { depthOfFoot } from '../world/depth'
import { SlashArc } from './SlashArc'
import type { Chopper } from './TreeEffects'
import { awayFrom, copyOfPiece, footOf, OVER_PIECE, towardFarmer } from './wildFoot'
import type { WorkEffects } from './WorkEffects'

/**
 * What a blow does to a wild piece on screen (Lucas 2026-12-10: the look tells what happens). The piece's own image
 * already shows what stands now (FarmWilds); what was there goes out as a copy: weeds are cut off, a rock bursts. What
 * the axe does is `TreeEffects`.
 */
export class WildEffects {
  private readonly foot = vec2()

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

  /**
   * A blow on a rock that still stands (Lucas 2026-12-11), on the farm and in the mine alike (Lucas 2026-12-18): it jolts
   * squat on the bite and springs back, the camera knocks (one's own blow), and stone chips with a spark
   * burst on the side the blow came from.
   */
  rockHit(image: Phaser.GameObjects.Image, spot: WildSpot, { foot, isOwn }: Chopper): void {
    const feel = ROCK_HIT_FEEL
    this.scene.tweens.killTweensOf(image)
    image.setScale(feel.stretchX, feel.squashY)
    this.scene.tweens.add({ targets: image, scaleX: 1, scaleY: 1, ease: 'Back.easeOut', duration: feel.squashMs })
    if (isOwn) this.scene.cameras.main.shake(feel.cameraShakeMs, feel.cameraShakeIntensity)
    const toward = towardFarmer(spot, foot, feel.chipsTowardTiles)
    this.effects.playAtPoint(EFFECT.stoneChips, toward.x, toward.y)
  }

  /**
   * The last blow on a rock: it swells and bursts in rock dust, chips and a jolt of the camera, and is gone. Its
   * stones come out on the server's answer (rockStones).
   */
  rockBursts(frame: string, spot: WildSpot, { foot, isOwn }: Chopper): void {
    const feel = ROCK_BREAK_FEEL
    const ghost = this.copyOf(frame, spot)
    this.scene.tweens.add({
      targets: ghost,
      scale: feel.swellScale,
      alpha: 0,
      ease: 'Quad.easeOut',
      duration: feel.burstMs,
      onComplete: () => ghost.destroy(),
    })
    if (isOwn) this.scene.cameras.main.shake(feel.shakeMs, feel.shakeIntensity)
    this.effects.playAtPoint(EFFECT.dust, spot.position.x, spot.position.y)
    this.effects.playAtPoint(EFFECT.stoneChips, spot.position.x, spot.position.y)
    const toward = towardFarmer(spot, foot, ROCK_HIT_FEEL.chipsTowardTiles)
    this.effects.playAtPoint(EFFECT.stoneChips, toward.x, toward.y)
  }

  /** Runs once a rock that just broke has burst. */
  afterBurst(run: () => void): void {
    this.scene.time.delayedCall(ROCK_BREAK_FEEL.burstMs, run)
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
    const from = footOf(spot)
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
        .setDepth(depthOfFoot(to.y) + OVER_PIECE)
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
  weedsCut(frame: string, spot: WildSpot, { foot: farmer, isOwn }: Chopper, facing: Facing): Vec2 {
    // The blade comes down on the far side of the farmer from the clump and sweeps across to it (the rocar cycle);
    // a mirrored view swings the other way.
    const mirrored = ROCAR_MIRRORED.includes(facing) ? -1 : 1
    const side = -awayFrom(spot, farmer) * mirrored
    tileToWorld(farmer.x, farmer.y, this.foot)
    const overFarmer = depthOfFoot(Math.max(this.foot.y, footOf(spot).y)) + OVER_PIECE
    const slash = new SlashArc(this.scene, farmer, spot.position, side, overFarmer)
    slash.play()
    if (isOwn) this.scene.cameras.main.shake(SLASH_FEEL.shakeMs, SLASH_FEEL.shakeIntensity)

    const feel = WEEDS_CUT_FEEL
    const stubble = this.copyOf(frame, spot)
    const top = this.copyOf(frame, spot)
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
    const away = awayFrom(spot, farmer)
    const clump = footOf(spot)
    const land = this.landing(clump, tileToWorld(farmer.x, farmer.y, vec2()), away)
    // It turns about its cut edge, which drops onto the ground at the landing point: lying there, it never rises
    // over the farmer. (Turning about the foot, below the cut, swung it high and far.)
    const edgeY = top.y - top.displayOriginY + cutAt
    top.setOrigin(top.originX, cutAt / height).setPosition(top.x, edgeY)
    const from = { x: top.x, y: top.y }
    const hop = { t: 0 }
    top.setDepth(depthOfFoot(land.y) + OVER_PIECE)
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
    const ghost = this.copyOf(frame, spot)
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

  private copyOf(frame: string, spot: WildSpot): Phaser.GameObjects.Image {
    return copyOfPiece(this.scene, frame, spot.position, this.imageOf(spot.id)?.tint)
  }
}
