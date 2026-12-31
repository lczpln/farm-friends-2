import type { CollisionGrid } from '../collision/CollisionGrid'
import { isFacing, type Facing } from '../iso/facing'
import type { Vec2 } from '../iso/vector'
import { NpcWalker, type WalkerBody } from '../movement/npcWalker'
import { facingTowards, NpcAttention } from './npcAttention'
import { NPC_TALK_REACH_TILES } from './npcTalk'

/** Where an NPC stands, faces and whether they walk: their fields in a room's state, or a plain object. */
export interface NpcStance extends WalkerBody {
  moving: boolean
}

/**
 * How every NPC moves and looks at people, the same whether a room runs them or a player's own screen does (Lucas
 * 2026-12-31). It writes to the stance it is given; what they walk for and when is their own business.
 */
export class NpcBody<S extends NpcStance = NpcStance> {
  private readonly walker: NpcWalker
  private readonly attention = new NpcAttention()

  constructor(
    readonly state: S,
    grid: CollisionGrid,
    walkSpeed: number,
    /** Which way they look with nobody about. */
    private readonly restFacing: Facing,
  ) {
    this.walker = new NpcWalker(grid, walkSpeed)
  }

  get facing(): Facing {
    return isFacing(this.state.facing) ? this.state.facing : this.restFacing
  }

  /** On their way somewhere, also while they wait for somebody to let them go on. */
  get isOnTheWay(): boolean {
    return this.walker.walking
  }

  /** Sets off for these points in order (replacing any walk under way); none ends the walk. */
  setOff(goals: readonly Vec2[]): void {
    this.walker.setOff(goals)
  }

  /** Walks on. True when they got to the last goal on this step. */
  walk(deltaMs: number): boolean {
    const arrived = this.walker.step(this.state, deltaMs, this.facing)
    this.state.moving = this.walker.walking
    return arrived
  }

  stand(): void {
    this.state.moving = false
  }

  /** There at once, with no walk. */
  placeAt({ x, y }: Readonly<Vec2>): void {
    this.setOff([])
    this.state.x = x
    this.state.y = y
    this.stand()
  }

  turnTo(facing: Facing): void {
    if (this.state.facing !== facing) this.state.facing = facing
  }

  face(target: Readonly<Vec2>): void {
    this.turnTo(facingTowards(this.state, target, this.facing))
  }

  /** Whether somebody there may talk to them. */
  isInReach(player: Readonly<Vec2>): boolean {
    return Math.hypot(player.x - this.state.x, player.y - this.state.y) <= NPC_TALK_REACH_TILES
  }

  /** Somebody talks to them or trades: they turn to them, and have eyes for nobody else for a while. */
  attendTo(player: Readonly<Vec2>, now: number): void {
    this.attention.talkTo(player, now)
    this.face(player)
  }

  /**
   * They stand and look at whoever talks to them or comes close, else their own way (`rest`, the way they look with
   * nobody about when left out).
   */
  lookAtPeople(players: readonly Readonly<Vec2>[], now: number, rest?: Readonly<Vec2>): void {
    this.stand()
    const near = this.attention.lookFrom(this.state, players, now) ?? rest
    if (near) this.face(near)
    else this.turnTo(this.restFacing)
  }

  /** Easy to tap: on a walk they wait, turned to whoever is close or just talked to them. True when they stopped. */
  waitForPeople(players: readonly Readonly<Vec2>[], now: number): boolean {
    const near = this.attention.lookFrom(this.state, players, now)
    if (!near && !this.attention.isHeld(now)) return false
    this.stand()
    if (near) this.face(near)
    return true
  }
}
