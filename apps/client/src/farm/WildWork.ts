import { findPath, vec2, type CollisionGrid, type Vec2, type WildSpot } from '@ff2/shared'
import type { Player } from '../entities/Player'
import { WILD_STAND_DIRECTIONS, WILD_STAND_TILES, WILD_SWING, type WildAction } from '../constants/wilds'
import { ACTION } from '../constants/interaction'

/** One wild piece the farmer was sent to clear. */
export interface WildJob {
  spot: WildSpot
  action: WildAction
  /** Whether the piece blocks the ground (a trunk): the farmer stands a step off it. */
  solid: boolean
}

/** What landing a blow left: keep swinging (a tree still standing), or stop (felled, refused). */
export type BlowResult = 'again' | 'done'

type State = 'idle' | 'walking' | 'swinging' | 'paused'

/**
 * Sends the farmer to clear one wild piece: walk to a free place beside it, face it and swing the tool, landing each
 * blow on the cycle's impact frame (`land` sends the intent and plays what it did), until the piece falls or a blow
 * is refused. One piece at a time: a new order or a walk takes over.
 */
export class WildWork {
  private job: WildJob | undefined
  private state: State = 'idle'
  private swingMs = 0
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
  ) {}

  get isBusy(): boolean {
    return this.state !== 'idle'
  }

  /** The piece being cleared now, if any. */
  get current(): WildJob | undefined {
    return this.job
  }

  /** Goes to clear a piece; false when there is nowhere to stand beside it. */
  start(job: WildJob): boolean {
    this.clear()
    const stand = this.standFor(job)
    if (!stand) return false
    this.job = job
    if (stand.length === 0) this.beginSwing()
    else {
      this.player.walkPath(stand)
      this.state = 'walking'
    }
    return true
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
      if (this.job) this.beginSwing()
      else this.state = 'idle'
      return
    }
    if (this.state === 'idle') return
    if (this.state === 'walking') {
      if (!this.player.isWalkingPath) this.beginSwing()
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
      if (this.job && this.land(this.job) === 'done') this.job = undefined
    }
    if (this.swingMs < swing.durationMs) return
    if (this.job) this.beginSwing()
    else {
      this.player.endWork()
      this.state = 'idle'
    }
  }

  private beginSwing(): void {
    const job = this.job!
    this.player.face(job.spot.position.x, job.spot.position.y)
    this.swingAction = job.action
    this.player.startWork(WILD_SWING[job.action].cycle)
    this.swingMs = 0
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
    for (const stand of stands) {
      const path = findPath(this.collision, here, stand)
      if (path.length > 0) return path
    }
    return undefined
  }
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
