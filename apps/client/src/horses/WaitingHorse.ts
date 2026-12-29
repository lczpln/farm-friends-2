import { facingOfTileDelta, moveSpeedOn, WALK_SPEED_TILES_PER_SECOND, type Facing, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { HORSE_CYCLE, HORSE_MOODS, HORSE_SETTLES_TILES, RUN_OFF, RUN_UP, type HorseCycle } from '../constants/horses'
import type { HorseFigure } from './HorseFigure'
import { ridePace } from './ridePace'
import { lengthOf, type HorseRun } from './runs'
import type { Stand } from './Saddle'

const MS_PER_SECOND = 1000

/** Something a waiting horse does, so many times over its cycle; standing goes by the clock. */
interface Mood {
  cycle: HorseCycle
  times: number
  /** Until when it stands (ms of its own time). */
  until: number
}

/**
 * A horse waiting where its rider left it (#888): it stands, grazes, now and then neighs. It walks off to its place when
 * the rider got off somewhere it may not stay, and comes running when it is called.
 */
export class WaitingHorse {
  /** Where it stands now (tiles). */
  readonly at: Vec2
  private place: Vec2
  /** The points it still has to go through, its place the last. */
  private way: Vec2[] = []
  /** How fast it goes there (tiles per second), and for how long it has been going. */
  private speed: number = WALK_SPEED_TILES_PER_SECOND
  private goingMs = 0
  private isRunning = false
  private isLeaving = false
  private mood: Mood = { cycle: HORSE_CYCLE.idle, times: 0, until: 0 }
  private lived = 0
  private neighsNow = false

  constructor(
    readonly figure: HorseFigure,
    at: Vec2,
    private facing: Facing,
  ) {
    this.at = { x: at.x, y: at.y }
    this.place = this.at
    this.stand()
  }

  get isWalking(): boolean {
    return this.way.length > 0
  }

  /** It ran off, and is out of sight. */
  get isGone(): boolean {
    return this.isLeaving && !this.isWalking
  }

  /** A hoof came down as it ran. */
  get hoofLanded(): boolean {
    return this.isRunning && this.figure.hoofLanded
  }

  /** It starts to neigh on this frame. */
  get isNeighing(): boolean {
    return this.neighsNow
  }

  /** Where the room says it waits, turned that way. */
  sendTo(place: Vec2, facing: Facing): void {
    if (place.x !== this.place.x || place.y !== this.place.y) {
      this.place = { x: place.x, y: place.y }
      if (Math.hypot(place.x - this.at.x, place.y - this.at.y) > HORSE_SETTLES_TILES)
        this.setOff([this.place], WALK_SPEED_TILES_PER_SECOND, false)
      else {
        Object.assign(this.at, this.place)
        this.way = []
      }
    }
    if (!this.isWalking) this.facing = facing
  }

  /** It was called, and comes running this way to where the room says it waits. */
  runUp(run: HorseRun, place: Vec2): void {
    this.place = { x: place.x, y: place.y }
    Object.assign(this.at, run.start)
    const speed = lengthOf(run) / (RUN_UP.withinMs / MS_PER_SECOND)
    this.setOff([...run.way.slice(0, -1), this.place], Math.max(moveSpeedOn(this.figure.horse), speed), true)
  }

  /** It goes away, and is gone at the end of this way. */
  runOff({ way }: HorseRun): void {
    this.isLeaving = true
    this.setOff([...way], moveSpeedOn(this.figure.horse), true)
  }

  private setOff(way: Vec2[], speed: number, isRunning: boolean): void {
    this.way = way
    this.speed = speed
    this.isRunning = isRunning
    this.goingMs = 0
  }

  update(deltaMs: number, standOn: (at: Vec2) => Stand, isGrass: (at: Vec2) => boolean): void {
    this.lived += deltaMs
    this.neighsNow = false
    if (this.isWalking) this.walkOn(deltaMs)
    else this.live(isGrass)
    this.figure.play(this.isWalking ? HORSE_CYCLE.walk : this.mood.cycle, this.facing)
    this.figure.advance(deltaMs, this.isWalking ? this.speed / moveSpeedOn(this.figure.horse) : 1)
    this.figure.place(standOn(this.at))
    if (this.isLeaving) this.figure.setAlpha(Math.min(1, this.tilesLeft / RUN_OFF.fadesOver))
  }

  private get tilesLeft(): number {
    return lengthOf({ start: this.at, way: this.way })
  }

  private walkOn(deltaMs: number): void {
    this.goingMs += deltaMs
    const pace = this.isRunning ? ridePace(this.goingMs, this.isLeaving ? Infinity : this.tilesLeft) : 1
    let step = (this.speed * pace * deltaMs) / MS_PER_SECOND
    for (let next = this.way[0]; next && step > 0; next = this.way[0]) {
      const du = next.x - this.at.x
      const dv = next.y - this.at.y
      const left = Math.hypot(du, dv)
      this.facing = facingOfTileDelta(du, dv, this.facing)
      if (step < left) {
        this.at.x += (du * step) / left
        this.at.y += (dv * step) / left
        return
      }
      Object.assign(this.at, next)
      this.way.shift()
      step -= left
    }
    if (!this.isWalking) this.arrive()
  }

  private arrive(): void {
    // Glad to be there, it says so.
    if (this.isRunning && !this.isLeaving) this.neigh()
    else this.stand()
  }

  private neigh(): void {
    this.mood = { cycle: HORSE_CYCLE.neigh, times: 1, until: this.lived }
    this.neighsNow = true
  }

  /** One thing after another, standing for a while between two. */
  private live(isGrass: (at: Vec2) => boolean): void {
    const { cycle, times, until } = this.mood
    if (cycle !== HORSE_CYCLE.idle) {
      if (this.figure.loops >= times) this.stand()
      return
    }
    if (this.lived < until) return
    const { grazes, neighs } = HORSE_MOODS
    const luck = Math.random()
    if (luck < neighs.chance) this.neigh()
    else if (luck < neighs.chance + grazes.chance && isGrass(this.at))
      this.mood = { cycle: HORSE_CYCLE.graze, times: Phaser.Math.Between(...grazes.times), until }
    else this.stand()
  }

  private stand(): void {
    this.mood = {
      cycle: HORSE_CYCLE.idle,
      times: 0,
      until: this.lived + Phaser.Math.Between(...HORSE_MOODS.standsMs),
    }
  }
}
