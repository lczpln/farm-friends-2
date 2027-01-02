import { isBigTreeFrame, TILE_WIDTH, tileToWorld, vec2, worldToTile, type Vec2, type WildSpot } from '@ff2/shared'
import Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { ICONS_KEY } from '../constants/entry'
import {
  AXE_CHIPS,
  BIG_TREE_FALL_FEEL,
  chopFeelOf,
  CROWN_FROM_TOP,
  FALLEN_TRUNK_POINTS,
  LOG_SPREAD,
  LOGS_REACH_TILES,
  LOGS_TUMBLE_FEEL,
  STORM_FALL_FEEL,
  STUMP_PULL_FEEL,
  TREE_FALL_FEEL,
  TRUNK_SPLIT_FEEL,
  WEAK_AXE_FEEL,
  FRUIT_PICK_FEEL,
  WILD_HIT_FEEL,
} from '../constants/wilds'
import { iconFrame } from '../ui/icons'
import { depthOfFoot } from '../world/depth'
import { treeLook } from '../world/pieceName'
import type { ShakenLook } from '../world/FallingLeaves'
import { PICKED_LEAVES } from '../constants/ambient'
import type { TippingShadow } from '../world/TippingShadow'
import { logHops, type LogHop, type TrunkLine } from './logHops'
import { shiverAngle, type ShiverFeel } from './shiver'
import { awayFrom, copyOfPiece, footOf, OVER_PIECE, towardFarmer } from './wildFoot'
import type { WorkEffects } from './WorkEffects'

/** What a blow's chips draw over: the trunk, its copy and whoever swings the axe. */
const CHIPS_OVER = 1

/** Who swings an axe, as their blow is shown. */
export interface Chopper {
  /** Where they stand (tiles). */
  foot: Vec2
  /** Where the axe's edge is as it bites (world px), when their picture tells. */
  edge?: Vec2
  /** This player's own blow: only that one moves the camera. */
  isOwn: boolean
}

/** What a tree's look needs from the map it stands on. */
export interface TreeEffectsParts {
  scene: Phaser.Scene
  effects: WorkEffects
  /** Shakes a few leaves loose from a struck tree's crown (FallingLeaves.shakeLoose). */
  shakeLeavesLoose?: (tree: Phaser.GameObjects.Image, look?: ShakenLook) => void
  /** The image on a wild spot, whose tint (the farm's biome) every copy of what stood there takes. */
  imageOf: (pieceId: number) => Phaser.GameObjects.Image | undefined
  /** A tree starts to fall as this copy: a farmer behind it stays in sight. */
  falling: (tree: Phaser.GameObjects.Image) => void
}

/** The wood a felled piece breaks into comes out of it like this. */
export type LogHops = (count: number) => LogHop[]

/**
 * What an axe does to a tree on screen (Lucas 2026-12-10: the look tells what happens). A blow shakes the tree itself;
 * the last one leaves the piece's own image showing what stands now, and what was there goes as a copy: the tree tips
 * over and crashes, a storm's trunk breaks where it lies, a stump is wrenched out.
 */
export class TreeEffects {
  /** The shiver running on each struck tree, so the next blow restarts it. */
  private readonly shivers = new Map<Phaser.GameObjects.Image, Phaser.Tweens.Tween>()

  constructor(private readonly parts: TreeEffectsParts) {}

  /**
   * The axe bites: the tree shivers away from the farmer and drops leaves, chips burst at the axe's edge and the
   * camera knocks, harder on the last blow.
   */
  bite(spot: WildSpot, { foot, edge, isOwn }: Chopper, isLast: boolean): void {
    const { scene, effects, imageOf, shakeLeavesLoose } = this.parts
    const feel = chopFeelOf(isLast)
    const tree = imageOf(spot.id)
    if (tree) {
      this.shiver(tree, awayFrom(spot, foot))
      shakeLeavesLoose?.(tree)
    }
    if (isOwn) scene.cameras.main.shake(feel.cameraShakeMs, feel.cameraShakeIntensity)
    const farmer = tileToWorld(foot.x, foot.y, vec2())
    const depth = Math.max(tree?.depth ?? 0, depthOfFoot(farmer.y)) + CHIPS_OVER
    const from = edge ? offEdge(edge, farmer) : offTrunk(spot, foot)
    const chips = isLast ? EFFECT.strongChips : EFFECT.chips
    effects.burst(chips, from, { depth, fromFrame: AXE_CHIPS.fromFrame, flipX: farmer.x > from.x })
    effects.playAtPoint(EFFECT.leaves, spot.position.x, spot.position.y)
  }

  /** The ripe fruit leaves a tree: its crown jerks once and green leaves fall out of it. */
  fruitPicked(tree: Phaser.GameObjects.Image): void {
    this.shiver(tree, 1, FRUIT_PICK_FEEL)
    this.parts.shakeLeavesLoose?.(tree, PICKED_LEAVES)
  }

  private shiver(tree: Phaser.GameObjects.Image, away: number, feel: ShiverFeel = WILD_HIT_FEEL): void {
    this.shivers.get(tree)?.stop()
    tree.setAngle(0)
    const shiver = this.parts.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: feel.shakeMs,
      onUpdate: (tween) => tree.setAngle(shiverAngle(tween.getValue() ?? 1, away, feel)),
      onStop: () => tree.setAngle(0),
      onComplete: () => {
        tree.setAngle(0)
        this.shivers.delete(tree)
      },
    })
    this.shivers.set(tree, shiver)
  }

  /** The struck tree stands still again (felled: its stump must not go on shivering). */
  stopShiver(tree: Phaser.GameObjects.Image): void {
    this.shivers.get(tree)?.stop()
    this.shivers.delete(tree)
  }

  /** An axe too weak glances off: the trunk gives a hair and stands. */
  glanced(spot: WildSpot, farmer: Vec2): void {
    const tree = this.parts.imageOf(spot.id)
    if (!tree) return
    const { x } = footOf(spot)
    this.stopShiver(tree)
    tree.setX(x + awayFrom(spot, farmer) * WEAK_AXE_FEEL.joltPx)
    this.parts.scene.time.delayedCall(WEAK_AXE_FEEL.joltMs, () => tree.setX(x))
  }

  /**
   * The last blow on a tree: it leans while it creaks, tips over away from the farmer, slowly then fast, lands with a
   * bounce, dust and a jolt of the camera, and fades; the `shadow` it cast goes down with it. A big one lands harder,
   * all along its trunk. Returns how its logs come out of it.
   */
  treeFalls(frame: string, spot: WildSpot, { foot, isOwn }: Chopper, shadow?: TippingShadow): LogHops {
    const { scene, effects, falling } = this.parts
    const away = awayFrom(spot, foot)
    const ghost = this.copyOf(treeLook(frame, spot.id), spot)
    falling(ghost)
    shadow?.follow(ghost)
    const isBig = isBigTreeFrame(frame)
    const fall = isBig ? BIG_TREE_FALL_FEEL : TREE_FALL_FEEL
    const along = (tiles: number) => ({ u: spot.position.x + tiles * away, v: spot.position.y - tiles * away })
    const lands = () => {
      if (isOwn) scene.cameras.main.shake(fall.shakeMs, fall.shakeIntensity)
      for (const { u, v } of fall.dustTiles.map(along)) effects.playAtPoint(EFFECT.dust, u, v, fall.dustScale)
      for (const { u, v } of fall.leavesTiles.map(along)) effects.playAtPoint(EFFECT.leaves, u, v)
      scene.tweens.add({
        targets: ghost,
        alpha: 0,
        delay: fall.liesMs,
        duration: fall.fadeMs,
        onComplete: () => ghost.destroy(),
      })
    }
    scene.tweens.chain({
      targets: ghost,
      tweens: [
        { angle: away * fall.leanDegrees, ease: fall.leanEase, duration: fall.leanMs },
        { angle: away * fall.degrees, ease: fall.ease, duration: fall.ms },
        {
          angle: away * (fall.degrees - fall.bounceDegrees),
          ease: 'Sine.easeOut',
          duration: fall.bounceMs,
          yoyo: true,
          onStart: lands,
        },
      ],
    })
    const base = footOf(spot)
    const size = isBig ? 'bigTree' : 'smallTree'
    return this.logsAlong({ base, crown: vec2(base.x + away * LOGS_REACH_TILES[size] * TILE_WIDTH, base.y) }, size)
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
    const { scene } = this.parts
    const ghost = this.copyOf(treeLook(frame, spot.id), spot, root).setDepth(trunk.depth)
    shadow?.follow(ghost)
    // The copy's foot slides onto the trunk's base and it turns about it to point at the trunk's crown (world px),
    // shortening to reach exactly there, so the trunk takes over with no jump.
    const line = trunkLineOf(trunk) ?? { base: vec2(ghost.x, ghost.y), crown: vec2(ghost.x, ghost.y) }
    const { base, crown } = line
    const reach = { x: crown.x - base.x, y: crown.y - base.y }
    const height = (ghost.frame.pivotY - CROWN_FROM_TOP) * ghost.frame.realHeight
    trunk.setAlpha(0)
    scene.tweens.add({
      targets: ghost,
      x: base.x,
      y: base.y,
      angle: Phaser.Math.RadToDeg(Math.atan2(reach.x, -reach.y)),
      scaleY: Math.hypot(reach.x, reach.y) / height,
      ease: feel.ease,
      duration: feel.ms,
      onComplete: () => {
        scene.tweens.add({ targets: trunk, alpha: 1, duration: feel.fadeMs })
        scene.tweens.add({ targets: ghost, alpha: 0, duration: feel.fadeMs, onComplete: () => ghost.destroy() })
        scene.tweens.add({ targets: trunk, y: trunk.y - feel.knockPx, duration: feel.knockMs, yoyo: true })
        scene.cameras.main.shake(feel.shakeMs, feel.shakeIntensity)
        this.dustAlong(line)
        landed()
      },
    })
  }

  /**
   * The last blow on a storm's trunk lying with its foot at `lying` (#305): a copy of it cracks, sags and fades in dust
   * and leaves all along it. Returns how its logs come out of it.
   */
  trunkSplits(frame: string, spot: WildSpot, lying: Vec2, { isOwn }: Chopper): LogHops {
    const { scene } = this.parts
    const feel = TRUNK_SPLIT_FEEL
    const ghost = this.copyOf(frame, spot, lying)
    const line = trunkLineOf(ghost) ?? { base: footOf(spot), crown: vec2(ghost.x, ghost.y) }
    scene.tweens.add({
      targets: ghost,
      scaleY: feel.scaleY,
      alpha: 0,
      ease: feel.ease,
      duration: feel.ms,
      onComplete: () => ghost.destroy(),
    })
    if (isOwn) scene.cameras.main.shake(feel.shakeMs, feel.shakeIntensity)
    this.dustAlong(line)
    return this.logsAlong(line, 'stormTrunk')
  }

  /** Dust rises along a trunk on the ground, and leaves at its crown. */
  private dustAlong({ base, crown }: TrunkLine): void {
    const { effects } = this.parts
    const { dustAlong, dustScale, leavesAlong } = STORM_FALL_FEEL
    const along = (share: number): Vec2 =>
      worldToTile(base.x + (crown.x - base.x) * share, base.y + (crown.y - base.y) * share, vec2())
    for (const at of dustAlong.map(along)) effects.playAtPoint(EFFECT.dust, at.x, at.y, dustScale)
    for (const at of leavesAlong.map(along)) effects.playAtPoint(EFFECT.leaves, at.x, at.y)
  }

  /**
   * The last blow on a stump: it is wrenched up out of the ground, tilting, in a puff of earth, and another takes its
   * place as it goes (critic 2026-12-26: it was gone from one frame to the next). Returns how its logs come out of the
   * hole.
   */
  stumpPulled(frame: string, spot: WildSpot, { foot }: Chopper): LogHops {
    const { scene, effects } = this.parts
    const away = awayFrom(spot, foot)
    const ghost = this.copyOf(frame, spot)
    const puff = () => effects.playAtPoint(EFFECT.dust, spot.position.x, spot.position.y)
    scene.tweens.add({
      targets: ghost,
      y: ghost.y - STUMP_PULL_FEEL.liftPx,
      angle: away * STUMP_PULL_FEEL.tiltDegrees,
      ease: STUMP_PULL_FEEL.ease,
      duration: STUMP_PULL_FEEL.ms,
      onComplete: () => {
        ghost.destroy()
        puff()
      },
    })
    scene.tweens.add({
      targets: ghost,
      alpha: 0,
      delay: STUMP_PULL_FEEL.fadesAfterMs,
      duration: STUMP_PULL_FEEL.fadeMs,
    })
    puff()
    const base = footOf(spot)
    return this.logsAlong({ base, crown: vec2(base.x + away * LOGS_REACH_TILES.stump * TILE_WIDTH, base.y) }, 'stump')
  }

  private logsAlong(line: TrunkLine, piece: keyof typeof LOG_SPREAD): LogHops {
    return (count) => logHops(line, count, LOG_SPREAD[piece])
  }

  /**
   * A felled piece breaks into its logs, the wood the server gave (Lucas 2026-12-10: "madeiras caindo"; 2026-12-11: as
   * many as go into the bag): each hops out, spinning, bounces once on the grass and rests a beat; then `settled` gets
   * where it lies (world px) and the log is gone, to fly on as the bag's icon.
   */
  logsTumble(hops: readonly LogHop[], settled: (at: Vec2) => void): void {
    const { scene } = this.parts
    const feel = LOGS_TUMBLE_FEEL
    const frame = iconFrame(scene, feel.iconId)
    // Never under the trunk they come out of.
    const nearest = Math.max(...hops.map(({ from }) => from.y))
    hops.forEach(({ from, to }, i) => {
      const log = scene.add.image(from.x, from.y, ICONS_KEY, frame).setOrigin(0.5, 0.8)
      log.setDepth(depthOfFoot(Math.max(to.y, nearest)) + OVER_PIECE + CHIPS_OVER).setVisible(false)
      const side = Math.sign(to.x - from.x) || 1
      const hop = { t: 0 }
      scene.tweens.add({
        targets: hop,
        t: 1,
        delay: i * feel.staggerMs,
        duration: feel.hopMs,
        ease: 'Linear',
        onStart: () => log.setVisible(true),
        onUpdate: () => {
          const lift = Math.sin(hop.t * Math.PI) * feel.hopPx
          log.setPosition(
            Math.round(from.x + (to.x - from.x) * hop.t),
            Math.round(from.y + (to.y - from.y) * hop.t - lift),
          )
          log.setAngle(side * feel.spinDegrees * hop.t)
        },
        onComplete: () =>
          scene.tweens.add({
            targets: log,
            y: log.y - feel.bouncePx,
            duration: feel.bounceMs,
            yoyo: true,
            ease: 'Sine.easeOut',
            onComplete: () =>
              scene.time.delayedCall(feel.restMs, () => {
                settled(vec2(log.x, log.y))
                log.destroy()
              }),
          }),
      })
    })
  }

  private copyOf(frame: string, spot: WildSpot, foot = spot.position): Phaser.GameObjects.Image {
    return copyOfPiece(this.parts.scene, frame, foot, this.parts.imageOf(spot.id)?.tint)
  }
}

/** Where chips fly from at the axe's edge (world px): back toward the farmer, so they show beside the trunk too. */
function offEdge(edge: Vec2, farmer: Vec2): Vec2 {
  return vec2(edge.x + Phaser.Math.Clamp(farmer.x - edge.x, -AXE_CHIPS.backPx, AXE_CHIPS.backPx), edge.y)
}

/** Where chips fly from with no axe's edge to read (world px): off the trunk, on the farmer's side. */
function offTrunk(spot: WildSpot, farmer: Vec2): Vec2 {
  const side = towardFarmer(spot, farmer, AXE_CHIPS.towardTiles)
  const at = tileToWorld(side.x, side.y, vec2())
  return vec2(at.x, at.y - AXE_CHIPS.liftPx)
}

/** The line a lying trunk's picture lies on; undefined for a picture that is not one. */
function trunkLineOf(trunk: Phaser.GameObjects.Image): TrunkLine | undefined {
  const points = FALLEN_TRUNK_POINTS[trunk.frame.name]
  if (!points) return undefined
  const { base, crown } = points
  return { base: vec2(trunk.x + base.x, trunk.y + base.y), crown: vec2(trunk.x + crown.x, trunk.y + crown.y) }
}
