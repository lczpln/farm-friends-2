import { findPath, vec2, WILD_REACH_TILES, type CollisionGrid, type Vec2, type WildSpot } from '@ff2/shared'
import type { Player } from '../entities/Player'
import {
  WEAK_AXE_FEEL,
  WILD_STAND_DIRECTIONS,
  WILD_STAND_TILES,
  WILD_SWING,
  WILD_WALK_TRIES,
  type WildAction,
} from '../constants/wilds'
import { ACTION } from '../constants/interaction'

/** One wild piece the farmer was sent to clear. */
export interface WildJob {
  spot: WildSpot
  action: WildAction
  /** Whether the piece blocks the ground (a trunk): the farmer stands a step off it. */
  solid: boolean
}

/**
 * What landing a blow left: keep swinging (a tree still standing), stop (felled, refused), or stop short (an axe too
 * weak bounced off: WEAK_AXE_FEEL.overMs).
 */
export type BlowResult = 'again' | 'done' | 'glanced'

type State = 'idle' | 'walking' | 'swinging' | 'paused'

/**
 * Sends the farmer to clear one wild piece: walk to a free place beside it, face it and swing the tool, landing each
 * blow on the cycle's impact frame (`land` sends the intent and plays what it did), until the piece falls or a blow
 * is refused. He never swings from out of reach: a walk that ends short of the piece is walked again from there, then
 * given up. One piece at a time: a new order or a walk takes over.
 */
export class WildWork {
  private job: WildJob | undefined
  private state: State = 'idle'
  /** Walks set out on for this piece. */
  private walks = 0
  private swingMs = 0
  /** When the swing on show is over (ms from its start). */
  private swingEndsMs = 0
  private landed = false
  private whooshed = false
  private swingAction: WildAction = ACTION.chop

  constructor(
    private readonly player: Player,
    private readonly collision: CollisionGrid,
    private readonly land: (job: WildJob) => BlowResult,
    /** The swing's whoosh moment (WILD_SWING whooshMs), before the blow lands. */
    private readonly whoosh: (action: WildAction) => void = () => {},
    /**
     * Stand beside the piece rather than in front of it (a mine rock, #181 critic): in front, the farmer hides the
     * piece being struck.
     */
    private readonly standBeside = false,
    /** The farmer gave up: something keeps him from the piece. */
    private readonly gaveUp: () => void = () => {},
  ) {}

  get isBusy(): boolean {
    return this.state !== 'idle'
  }

  /** At the piece, swinging. */
  get isSwinging(): boolean {
    return this.state === 'swinging'
  }

  /** The piece being cleared now, if any. */
  get current(): WildJob | undefined {
    return this.job
  }

  /** Goes to clear a piece; false when there is nowhere to stand beside it. */
  start(job: WildJob): boolean {
    this.clear()
    this.walks = 0
    return this.approach(job)
  }

  /** Walks to a place beside the piece, or swings when already there; false when there is none to walk to. */
  private approach(job: WildJob): boolean {
    const stand = this.standFor(job)
    if (!stand) return false
    this.walks++
    this.job = job
    if (stand.length === 0) this.beginSwing()
    else {
      this.player.walkPath(stand)
      this.state = 'walking'
    }
    return true
  }

  /** The piece is down on the room's word: a swing whose blow just landed still plays to its end. */
  pieceDown(): void {
    if (this.state === 'swinging' && this.landed) this.job = undefined
    else this.clear()
  }

  clear(): void {
    if (this.state === 'swinging') this.player.endWork()
    if (this.state === 'walking') this.player.stopPath()
    this.job = undefined
    this.state = 'idle'
  }

  update(deltaMs: number, paused = false): void {
    if (paused) {
      if (this.state === 'swinging') {
        this.player.endWork()
        this.state = this.job ? 'paused' : 'idle'
      }
      return
    }
    if (this.state === 'paused') {
      if (this.job) this.swingOrApproach(this.job)
      else this.state = 'idle'
      return
    }
    if (this.state === 'idle') return
    if (this.state === 'walking') {
      if (!this.player.isWalkingPath) this.swingOrApproach(this.job!)
      return
    }
    // The swing plays to its end after the last blow, so the job is kept apart from the swing's action.
    this.swingMs += deltaMs
    const swing = WILD_SWING[this.swingAction]
    if (!this.whooshed && swing.whooshMs !== undefined && this.swingMs >= swing.whooshMs) {
      this.whooshed = true
      if (this.job) this.whoosh(this.swingAction)
    }
    if (!this.landed && this.swingMs >= swing.impactMs) {
      this.landed = true
      const result = this.job && this.land(this.job)
      if (result === 'glanced') this.swingEndsMs = this.swingMs + WEAK_AXE_FEEL.overMs
      if (result !== 'again') this.job = undefined
    }
    if (this.swingMs < this.swingEndsMs) return
    if (this.job) this.beginSwing()
    else {
      this.player.endWork()
      this.state = 'idle'
    }
  }

  /** The walk is over: swing if the piece is in reach; if something stopped the farmer short, walk again from there. */
  private swingOrApproach(job: WildJob): void {
    if (isInReach(this.player.position, job)) {
      this.beginSwing()
      return
    }
    if (this.walks < WILD_WALK_TRIES && this.approach(job)) return
    this.clear()
    this.gaveUp()
  }

  private beginSwing(): void {
    const job = this.job!
    this.player.face(job.spot.position.x, job.spot.position.y)
    this.swingAction = job.action
    this.player.startWork(WILD_SWING[job.action].cycle)
    this.swingMs = 0
    this.swingEndsMs = WILD_SWING[job.action].durationMs
    this.landed = false
    this.whooshed = false
    this.state = 'swinging'
  }

  /**
   * The path to the nearest free stand point beside the piece ([] when the farmer already stands at one), or
   * undefined when none can be reached.
   */
  private standFor(job: WildJob): Vec2[] | undefined {
    const reach =
      job.action === ACTION.mine ? WILD_STAND_TILES.rock : job.solid ? WILD_STAND_TILES.trunk : WILD_STAND_TILES.weeds
    const foot = job.spot.position
    const here = this.player.position
    const near = Math.hypot(here.x - foot.x, here.y - foot.y) <= reach + STAND_SLACK_TILES
    if (near && !(this.standBeside && inFront(here, foot))) return []
    const stands: Vec2[] = []
    for (let i = 0; i < WILD_STAND_DIRECTIONS; i++) {
      const angle = (i / WILD_STAND_DIRECTIONS) * Math.PI * 2
      const at = vec2(foot.x + Math.cos(angle) * reach, foot.y + Math.sin(angle) * reach)
      if (!this.collision.isBlockedAt(at.x, at.y)) stands.push(at)
    }
    const cost = (at: Vec2) =>
      Math.hypot(at.x - here.x, at.y - here.y) + (this.standBeside && inFront(at, foot) ? IN_FRONT_PENALTY_TILES : 0)
    stands.sort((a, b) => cost(a) - cost(b))
    let best: Vec2[] | undefined
    let bestCost = Infinity
    for (const stand of stands) {
      // Nearest first as the crow flies, and no way round is shorter than that: the rest can't beat the best walk.
      if (cost(stand) >= bestCost) break
      const path = findPath(this.collision, here, stand)
      const end = path.at(-1)
      // A stand point too tight for the farmer ends the path at the nearest free ground, maybe across the obstacle.
      if (!end || !isInReach(end, job)) continue
      const walk = cost(stand) + lengthOf(here, path) - Math.hypot(stand.x - here.x, stand.y - here.y)
      if (walk < bestCost) {
        best = path
        bestCost = walk
      }
    }
    return best
  }
}

/** Whether a blow from here reaches the piece (the server's rule, without its slack). */
function isInReach(at: Vec2, job: WildJob): boolean {
  return Math.hypot(at.x - job.spot.position.x, at.y - job.spot.position.y) <= WILD_REACH_TILES
}

/** How long a walk along a path is (tiles). */
function lengthOf(from: Vec2, path: readonly Vec2[]): number {
  return path.reduce((sum, at, i) => {
    const before = path[i - 1] ?? from
    return sum + Math.hypot(at.x - before.x, at.y - before.y)
  }, 0)
}

/** Already this close to a stand point's ring counts as standing there (no shuffle of a few pixels). */
const STAND_SLACK_TILES = 0.25
/** A stand point in front of the piece counts this much farther (tiles): one beside or behind wins when reachable. */
const IN_FRONT_PENALTY_TILES = 100
/** How far nearer the camera than the piece's foot (u + v, tiles) a stand point is "in front" of it. */
const IN_FRONT_TILES = 0.3

/** Whether a point stands in front of a foot on the screen (nearer the camera: drawn over it). */
function inFront(at: Vec2, foot: Vec2): boolean {
  return at.x + at.y - (foot.x + foot.y) > IN_FRONT_TILES
}
