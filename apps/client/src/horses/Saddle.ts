import type { Facing, HorseId, Vec2 } from '@ff2/shared'
import { CHARACTER_CYCLE } from '../constants/character'
import { HORSE_CYCLE, HORSE_LEAP, HORSE_LOOK, RIDING_DEPTH_STEP, SEAT_POINT } from '../constants/horses'
import type { Paperdoll } from '../entities/Paperdoll'
import type { HorseFigure } from './HorseFigure'
import { leapAt } from './leap'

/** Where something stands on the map as it is drawn: its foot (world px) and the depth it sorts at. */
export interface Stand {
  x: number
  y: number
  depth: number
}

/** The horse as somebody gets on or off it. */
export interface HorseStand {
  /** The ground it stands on (tiles), and where that is drawn. */
  at: Vec2
  stand: Stand
}

interface Leap extends HorseStand {
  /** Getting on; else off. */
  isUp: boolean
  /** The ground beside the horse (tiles). */
  ground: Vec2
  elapsedMs: number
  /** Runs once they sit, or stand on the ground: with the horse they left. */
  done: (left?: HorseFigure) => void
}

/**
 * What a farmer has to do with a horse (#888): they sit on one, get on and get off. It keeps the horse under them and
 * draws them in its saddle, in step with it. The farmer's own sprite stays on the ground under the horse, so all that
 * follows a farmer's foot (the camera, the lights, the grass) needs to know nothing of horses.
 */
export class Saddle {
  private horse: HorseFigure | undefined
  private leap: Leap | undefined

  constructor(private readonly doll: Paperdoll) {}

  /** The horse they sit on, or are getting on or off. */
  get mount(): HorseFigure | undefined {
    return this.horse
  }

  /** The horse they ride: none any more while they get off. */
  get riding(): HorseId | undefined {
    return this.leap && !this.leap.isUp ? undefined : this.horse?.horse
  }

  /** Between the ground and the saddle. */
  get isLeaping(): boolean {
    return this.leap !== undefined
  }

  /** On its back at once (they came in riding). */
  sit(horse: HorseFigure): void {
    if (this.horse && this.horse !== horse) this.horse.destroy()
    this.leap = undefined
    this.horse = horse
    horse.carry(true)
  }

  /** Off it at once: the horse they were on. */
  stepOff(): HorseFigure | undefined {
    const { horse } = this
    this.leap = undefined
    this.horse = undefined
    horse?.carry(false)
    this.doll.shift(0, 0)
    return horse
  }

  /** Leaps from `ground` (tiles) into the saddle of a horse that stands still. */
  getOn(horse: HorseFigure, ground: Vec2, stand: HorseStand, done: () => void): void {
    this.horse = horse
    this.leap = { ...stand, isUp: true, ground: { ...ground }, elapsedMs: 0, done }
  }

  /** Leaps down to `ground` (tiles); the horse stays. */
  getOff(ground: Vec2, stand: HorseStand, done: (left?: HorseFigure) => void): void {
    this.horse?.carry(false)
    this.leap = { ...stand, isUp: false, ground: { ...ground }, elapsedMs: 0, done }
  }

  /** Moves the horse's own cycle on, and the leap; returns the farmer's foot (tiles) during one. */
  advance(deltaMs: number, pace = 1): Vec2 | undefined {
    this.horse?.advance(deltaMs, pace)
    const { leap } = this
    if (!leap) return undefined
    leap.elapsedMs += deltaMs
    const { way } = leapAt(this.shareUp)
    const { ground, at } = leap
    return { x: ground.x + (at.x - ground.x) * way, y: ground.y + (at.y - ground.y) * way }
  }

  /** Ends a leap that is over, once they are drawn where it ends. */
  land(): void {
    const { leap } = this
    if (!leap || leap.elapsedMs < durationOf(leap)) return
    this.leap = undefined
    if (leap.isUp) {
      this.horse?.carry(true)
      leap.done()
    } else leap.done(this.stepOff())
  }

  /** How far they are on the way up: getting off runs it backwards. */
  private get shareUp(): number {
    const { leap } = this
    if (!leap) return 1
    const share = Math.min(1, leap.elapsedMs / durationOf(leap))
    return leap.isUp ? share : 1 - share
  }

  /** Both turned that way, the horse standing or going and its rider in step with it. */
  pose(facing: Facing, moving: boolean): void {
    const { horse, leap, doll } = this
    if (!horse) return
    horse.play(moving && !leap ? HORSE_CYCLE.walk : HORSE_CYCLE.idle, facing)
    const seat = this.seatOn(horse, facing)
    if (leap) {
      const { way, lift } = leapAt(this.shareUp)
      doll.poseAt(CHARACTER_CYCLE.mount, facing, this.shareUp)
      doll.shift(Math.round(seat.x * way), Math.round(seat.y * way - lift))
      return
    }
    doll.poseStep(moving ? HORSE_LOOK[horse.horse].gait : CHARACTER_CYCLE.astride, facing, horse.step)
    doll.shift(seat.x, seat.y)
  }

  /** From the horse's foot to where the rider's own foot has to be for them to sit in the saddle (px). */
  private seatOn(horse: HorseFigure, facing: Facing): Vec2 {
    const { saddle } = horse
    const seat = this.doll.fromFoot(CHARACTER_CYCLE.astride, facing, 0, SEAT_POINT)
    return saddle && seat ? { x: saddle.x - seat.x, y: saddle.y - seat.y } : { x: 0, y: 0 }
  }

  /**
   * Stands the horse where they are, `lift` px off the ground in a hop; one they get on or off stays in its place.
   * Returns the depth they are drawn at.
   */
  place(foot: Stand, lift = 0): number {
    const { horse, leap } = this
    if (!horse) return foot.depth
    if (!leap) {
      // Until its rider is dressed there is nobody to see, or a horse would come onto the map alone.
      horse.setVisible(this.doll.sprite.visible)
      horse.place(foot, lift)
      return foot.depth + RIDING_DEPTH_STEP
    }
    horse.place(leap.stand)
    return this.isOverHorse ? leap.stand.depth + RIDING_DEPTH_STEP : foot.depth
  }

  /** Near enough to the saddle to be drawn over the horse; before that they go by who stands in front. */
  get isOverHorse(): boolean {
    return this.horse !== undefined && leapAt(this.shareUp).way >= HORSE_LEAP.overAt
  }
}

const durationOf = ({ isUp }: Leap): number => (isUp ? HORSE_LEAP.upMs : HORSE_LEAP.downMs)
