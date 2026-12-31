import {
  facingOfTileDelta,
  moveWithCollision,
  screenDirectionToTile,
  tileToWorld,
  vec2,
  moveSpeedOn,
  type CollisionGrid,
  type Facing,
  type HorseId,
  type ToolId,
  type Vec2,
} from '@ff2/shared'
import Phaser from 'phaser'
import { CHARACTER_CYCLE, WALK_CYCLE_FRAMES, type CharacterCycle, type CharacterLook } from '../constants/character'
import type { TheftGesture } from '../constants/theft'
import { RECONNECT_AFTER_MS } from '../constants/net'
import { headAboveFootOfLook } from '../constants/village'
import type { HorseFigure } from '../horses/HorseFigure'
import { ridePace } from '../horses/ridePace'
import { Saddle, type Stand } from '../horses/Saddle'
import { PathWalker } from '../movement/PathWalker'
import type { NameNeighbour, NameSurroundings } from '../names/PlayerNames'
import type { GroundRise } from '../world/bridgeDeck'
import { depthOfFoot } from '../world/depth'
import { axeEdgeOf } from './axeEdge'
import { FigureShadow } from './FigureShadow'
import { heldToolsKey, withHeldTools } from './heldTools'
import { Paperdoll, type DollPoint } from './Paperdoll'
import { WalkSteps } from './WalkSteps'

const MS_PER_SECOND = 1000

/** The local player among the people names keep off. */
const LOCAL_PLAYER = 'eu'

/**
 * The local player's character: a ground position in tiles (the truth) and the paperdoll that shows it.
 * Moves by keyboard direction or along a tapped path; keyboard input cancels the path.
 */
export class Player implements NameNeighbour {
  /** Ground position of the foot, in tiles. */
  readonly position: Vec2
  facing: Facing = 'down'
  /** What the camera follows: the paperdoll's sprite, on the foot. */
  readonly sprite: Phaser.GameObjects.Sprite
  private readonly doll: Paperdoll
  private readonly shadow: FigureShadow
  private readonly saddle: Saddle
  /** How long they have been riding on without a stop. */
  private ridingMs = 0
  private readonly walker = new PathWalker()
  private moving = false
  private readonly steps = new WalkSteps(WALK_CYCLE_FRAMES)
  /** A foot landed on the last frame (the walk cycle's step frames). */
  private landed = false
  /** Footsteps landed since the farmer arrived (read by scripted checks). */
  stepsTaken = 0
  private theft?: TheftGesture
  /** A work cycle playing independently of movement (a hoe swing, for example). */
  private working: CharacterCycle | undefined
  private readonly world = vec2()
  private readonly moved = vec2()
  private readonly direction = vec2()
  /** How high a hop has lifted the farmer off the ground (world px); his shadows stay on the ground. */
  private lift = 0
  /** How high the ground he walks on is drawn (the bridge's deck, #275); his shadows stand on it too. */
  groundRise: GroundRise | undefined
  /** Leaping out with the garden fence (#314): no walking until they land. */
  private leaping = false
  private leap: Phaser.Tweens.TweenChain | undefined
  /** A depth over the world (a level-up stands the farmer over its veil), or undefined: his foot's depth. */
  private raisedDepth: number | undefined
  /** Where a room's floor is drawn, his shadow on it with no sun; undefined outdoors. */
  floorDepth: number | undefined
  /** The tiers the held tools are drawn at (heldToolsKey): the farmer is re-dressed only when one changes. */
  private toolsKey: string
  private outfit: CharacterLook

  constructor(
    private readonly scene: Phaser.Scene,
    start: Vec2,
    private grid: CollisionGrid,
    private readonly look: CharacterLook,
    tiers: Readonly<Partial<Record<ToolId, number>>>,
  ) {
    this.position = vec2(start.x, start.y)
    this.toolsKey = heldToolsKey(tiers)
    this.outfit = withHeldTools(look, tiers)
    this.doll = new Paperdoll(scene, this.outfit)
    this.sprite = this.doll.sprite
    this.shadow = new FigureShadow(scene, this.sprite)
    this.saddle = new Saddle(this.doll)
    this.syncSprites(false)
  }

  /** Holds each work cycle's tool in the metal of its tier (#420): re-dressed when a tier changes (the forge). */
  wearTools(tiers: Readonly<Partial<Record<ToolId, number>>>): void {
    const key = heldToolsKey(tiers)
    if (key === this.toolsKey) return
    this.toolsKey = key
    this.outfit = withHeldTools(this.look, tiers)
    this.doll.setLook(this.outfit)
  }

  /**
   * Rejoining after suspension can succeed before the layer requests recover. Keep the map covered
   * and retry the same outfit on the scene clock (cancelled on shutdown), without rejoining the room.
   */
  async waitForLook(loading: { offline(): void; retrying(): void }): Promise<void> {
    while (this.sprite.active) {
      const attempt = this.doll.ready
      try {
        await Promise.all([attempt, this.saddle.mount?.ready])
        if (this.doll.ready === attempt) return
      } catch (error) {
        if (!this.sprite.active || this.doll.ready !== attempt) continue
        console.error('[player] retrying farmer layers', error)
        loading.offline()
        await new Promise<void>((resolve) => this.scene.time.delayedCall(RECONNECT_AFTER_MS, resolve))
        if (!this.sprite.active || this.doll.ready !== attempt) continue
        loading.retrying()
        this.doll.setLook(this.outfit)
      }
    }
  }

  get headAboveFoot(): number {
    return (headAboveFootOfLook(this.look) + this.doll.raisedBy) * this.sprite.scaleY
  }

  // --- On horseback (#888) ----------------------------------------------------------------------------------------------

  /** The horse they ride; undefined on foot. */
  get riding(): HorseId | undefined {
    return this.saddle.riding
  }

  /** The horse under them, also while they get on or off it. */
  get horse(): HorseFigure | undefined {
    return this.saddle.mount
  }

  /** Getting on or off a horse: they go nowhere else until it is done. */
  get isMounting(): boolean {
    return this.saddle.isLeaping
  }

  /** On a horse at once: they came to this map riding. */
  rideIn(horse: HorseFigure): void {
    this.saddle.sit(horse)
    this.syncSprites(false)
  }

  /** Off their horse at once, where they stand. */
  stepOff(): HorseFigure | undefined {
    const left = this.saddle.stepOff()
    this.syncSprites(false)
    return left
  }

  /** Gets on a horse that stands at a ground point (tiles), turned as it is. */
  getOn(horse: HorseFigure, at: Vec2): void {
    this.standStill()
    this.facing = horse.facingNow
    this.saddle.getOn(horse, this.position, { at, stand: this.standOn(at) }, () => {})
  }

  /** Gets off to a ground point (tiles) beside the horse; then `done` with it. */
  getOff(to: Vec2, done: (horse: HorseFigure) => void): void {
    this.standStill()
    const at = vec2(this.position.x, this.position.y)
    this.saddle.getOff(to, { at, stand: this.standOn(at) }, (left) => left && done(left))
  }

  private standStill(): void {
    this.walker.stop()
    this.working = undefined
    this.theft = undefined
    this.ridingMs = 0
  }

  /** Where a ground point (tiles) is drawn on this map. */
  standOn({ x, y }: Vec2): Stand {
    const foot = tileToWorld(x, y, vec2())
    const rise = Math.round(this.groundRise?.(x, y) ?? 0)
    return { x: foot.x * this.areaScale, y: foot.y * this.areaScale - rise, depth: depthOfFoot(foot.y) }
  }

  /** The other players' names keep off the local player's face. */
  appendToNames(around: NameSurroundings): void {
    const { x, y, visible } = this.sprite
    if (!visible) return
    const head = this.headAboveFoot
    around.bodies.push({ id: LOCAL_PLAYER, x, y, head, moving: this.moving, named: 'never' })
    around.player = { x, y }
  }

  get isMoving(): boolean {
    return this.moving
  }

  /** Whether a foot landed on the last frame: a footstep's sound and dust go off there. */
  get stepLanded(): boolean {
    return this.landed
  }

  get isWalkingPath(): boolean {
    return this.walker.isWalking
  }

  get pathDestination(): Vec2 | undefined {
    return this.walker.destination
  }

  /** Tiles left of the path they walk, 0 when they walk none. */
  get walkLeft(): number {
    return this.walker.leftFrom(this.position)
  }

  walkPath(waypoints: readonly Vec2[]): void {
    this.walker.follow(waypoints)
  }

  stopPath(): void {
    this.walker.stop()
  }

  /** Advances the character by one frame; `screenX/Y` is the keyboard direction on screen (-1..1 each). */
  update(deltaMs: number, screenX: number, screenY: number, paused = false): void {
    if (this.leaping) {
      this.moving = false
      this.landed = false
      return
    }
    if (paused) {
      this.moving = false
      this.landed = false
      this.ridingMs = 0
      this.syncSprites(false)
      return
    }
    const pace = this.riding ? ridePace(this.ridingMs, this.walker.isWalking ? this.walkLeft : Infinity) : 1
    const leapt = this.saddle.advance(deltaMs, pace)
    if (leapt) {
      this.moving = false
      this.landed = false
      Object.assign(this.position, leapt)
      this.syncSprites(false)
      this.saddle.land()
      return
    }
    const distance = (moveSpeedOn(this.riding) * pace * deltaMs) / MS_PER_SECOND
    const startU = this.position.x
    const startV = this.position.y
    if (screenX !== 0 || screenY !== 0) {
      this.walker.stop()
      screenDirectionToTile(screenX, screenY, this.direction)
      moveWithCollision(this.grid, this.position, this.direction.x * distance, this.direction.y * distance)
    } else if (this.walker.isWalking) {
      this.walker.step(this.grid, this.position, distance, this.moved)
    }
    const du = this.position.x - startU
    const dv = this.position.y - startV
    const walking = du !== 0 || dv !== 0
    this.moving = walking
    this.ridingMs = walking ? this.ridingMs + deltaMs : 0
    if (walking) {
      this.working = undefined
      this.theft = undefined
      this.facing = facingOfTileDelta(du, dv, this.facing)
    }
    this.syncSprites(walking)
    const { mount } = this.saddle
    this.landed = mount ? walking && mount.hoofLanded : this.steps.update(walking ? this.doll.walkFrame() : undefined)
    if (this.landed) this.stepsTaken++
  }

  /** The server owns the theft. A step can release its pose before the stop notice arrives. */
  setTheft(gesture?: TheftGesture): void {
    this.theft = gesture
    if (gesture) this.face(gesture.x, gesture.y)
    else this.syncSprites(this.moving)
  }

  /** Plays a work cycle once, facing the way it faces now (call face() first); walking ends it. */
  startWork(cycle: CharacterCycle): void {
    this.working = cycle
    this.doll.playOnce(cycle, this.facing)
  }

  /** Plays a work cycle once, then loops `then` until the work ends (the rod's cast, then the line in the water). */
  startWorkThen(cycle: CharacterCycle, then: CharacterCycle): void {
    this.working = then
    this.doll.playOnceThen(cycle, then, this.facing)
  }

  /** Loops a work cycle until the work ends (the rod held while the line is out, hauled while a fish fights). */
  loopWork(cycle: CharacterCycle): void {
    this.working = cycle
    this.doll.play(cycle, this.facing)
  }

  /** Holds the frame on show this long (the pause on a blow that lands), then the cycle goes on. */
  holdPose(ms: number): void {
    this.doll.hold(this.sprite.scene, ms)
  }

  /** The tool bounces off what it hit: the swing steps back from art frame `from` to `to` over `ms` and holds (#182). */
  bounceBack(from: number, to: number, ms: number): void {
    this.doll.rewind(this.sprite.scene, from, to, ms)
  }

  /** A point of the frame on show (a held tool's anchor, like the can's spout), in world px. */
  pointOf(name: string): DollPoint | undefined {
    return this.doll.pointOf(name)
  }

  /** Where a point of a frame (from 0) of a cycle is (world px), facing as he does now, whatever frame is on show. */
  pointOfCycle(cycle: CharacterCycle, index: number, name: string): DollPoint | undefined {
    return this.doll.pointOfCycle(cycle, this.facing, index, name)
  }

  /** Where the edge of the axe is on the frame it bites, facing the way he faces now (world px). */
  get axeEdge(): DollPoint | undefined {
    return axeEdgeOf(this.doll, this.facing)
  }

  /** Where the edge of the axe is as it bites, were he facing that way (px on screen from his foot). */
  axeReach(facing: Facing): Vec2 | undefined {
    const edge = axeEdgeOf(this.doll, facing)
    return edge && vec2(edge.x - this.sprite.x, edge.y - this.sprite.y)
  }

  /** The work is done: back to idle. */
  endWork(): void {
    this.working = undefined
    this.syncSprites(false)
  }

  /** Whether he is still at this work cycle: a step ends it. */
  isDoing(cycle: CharacterCycle): boolean {
    return this.working === cycle
  }

  areaScale = 1
  setCollision(grid: CollisionGrid) {
    this.grid = grid
  }

  /** Puts the character at a ground point at once (the server corrected its position). Stops any path. */
  placeAt(x: number, y: number): void {
    this.walker.stop()
    this.position.x = x
    this.position.y = y
    this.syncSprites(false)
  }

  /** Lifts the farmer off the ground by `px` (world px) where he stands, his shadow left on the ground (a cart's rattle). */
  setLift(px: number): void {
    this.lift = px
    this.placeSprite()
  }

  /** A happy hop (a new Nível): the farmer leaves the ground and lands again, wherever he is going. */
  hop(look: { height: number; upMs: number; downMs: number }): void {
    const jump = { lift: 0 }
    const lift = () => {
      this.lift = jump.lift
      this.placeSprite()
    }
    this.scene.tweens.chain({
      targets: jump,
      tweens: [
        { lift: look.height, duration: look.upMs, ease: 'Quad.easeOut', onUpdate: lift },
        { lift: 0, duration: look.downMs, ease: 'Quad.easeIn', onUpdate: lift, onComplete: lift },
      ],
    })
  }

  /**
   * The farmer leaps to a ground point like a fence board (#314): crouches, flies in an arc stretched tall and lands
   * with a bounce. Walking and the keys do nothing until they land; then `onLand` runs.
   */
  leapTo(
    x: number,
    y: number,
    look: { crouchScaleY: number; crouchMs: number; flyMs: number; lift: number; landScaleY: number; landMs: number },
    onLand: () => void,
  ): void {
    this.walker.stop()
    this.leaping = true
    const from = { x: this.position.x, y: this.position.y }
    const flight = { t: 0 }
    const sprite = this.sprite
    this.leap = this.scene.tweens.chain({
      targets: sprite,
      tweens: [
        { scaleY: look.crouchScaleY, duration: look.crouchMs, ease: 'Quad.easeOut' },
        {
          targets: flight,
          t: 1,
          duration: look.flyMs,
          ease: 'Sine.easeInOut',
          onStart: () => sprite.setScale(1),
          onUpdate: () => {
            this.position.x = Phaser.Math.Linear(from.x, x, flight.t)
            this.position.y = Phaser.Math.Linear(from.y, y, flight.t)
            this.lift = Math.sin(flight.t * Math.PI) * look.lift
            this.syncSprites(false)
          },
        },
        { scaleY: look.landScaleY, duration: look.landMs / 2, ease: 'Quad.easeOut' },
        { scaleY: 1, duration: look.landMs / 2, ease: 'Quad.easeIn' },
      ],
      onComplete: () => {
        this.endLeap(x, y)
        onLand()
      },
    })
  }

  /** The leap ends at once where it lands (a show hurried). */
  endLeap(x: number, y: number): void {
    if (!this.leaping) return
    this.leap?.stop()
    this.leap = undefined
    this.leaping = false
    this.lift = 0
    this.sprite.setScale(1)
    this.placeAt(x, y)
  }

  /** Stands the farmer over everything under `depth` (a level-up's veil), or back in the world with undefined. */
  setRaised(depth: number | undefined): void {
    this.raisedDepth = depth
    this.placeSprite()
  }

  /** Turns to face a ground point (tiles), e.g. the tile being worked. */
  face(u: number, v: number): void {
    this.facing = facingOfTileDelta(u - this.position.x, v - this.position.y, this.facing)
    this.syncSprites(false)
  }

  /** Turns the character that way where it stands. */
  turnTo(facing: Facing): void {
    this.facing = facing
    this.syncSprites(false)
  }

  /** Draw a step up a raised doorstep without changing the server's walkable ground point. */
  stepOnto(x: number, y: number, progress: number): void {
    this.sprite.setPosition(
      Math.round(this.world.x + (x - this.world.x) * progress),
      Math.round(this.world.y + (y - this.world.y) * progress),
    )
    this.shadow.follow()
  }

  private syncSprites(walking: boolean): void {
    tileToWorld(this.position.x, this.position.y, this.world)
    if (this.saddle.mount) this.saddle.pose(this.facing, walking)
    else if (this.theft) this.doll.pose(this.theft.cycle, this.facing, this.theft.frame)
    else if (!this.working) this.doll.play(walking ? CHARACTER_CYCLE.walk : CHARACTER_CYCLE.idle, this.facing)
    this.placeSprite()
  }

  private placeSprite(): void {
    const rise = Math.round(this.groundRise?.(this.position.x, this.position.y) ?? 0)
    const x = this.world.x * this.areaScale
    const y = this.world.y * this.areaScale - rise
    const lift = Math.round(this.lift)
    this.sprite.setPosition(x, y - lift)
    const depth = this.saddle.place({ x, y, depth: this.raisedDepth ?? depthOfFoot(this.world.y) }, lift)
    // Phaser queues a scene sort even when setDepth writes the same value.
    if (this.sprite.depth !== depth) this.sprite.setDepth(depth)
    this.layShadow(!this.saddle.isOverHorse, y)
  }

  /** Lays his shadow under his picture, wherever something moved it to; `touchesGround` false takes the round one away. */
  layShadow(touchesGround: boolean, groundY = this.sprite.y + Math.round(this.lift)): void {
    const { shadow } = this
    shadow.scaleFoot(this.areaScale)
    shadow.setTouchesGround(touchesGround)
    shadow.follow(groundY, this.floorDepth)
  }
}
