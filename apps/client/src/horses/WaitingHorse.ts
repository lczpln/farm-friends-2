import { facingOfTileDelta, WALK_SPEED_TILES_PER_SECOND, type Facing, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { HORSE_CYCLE, HORSE_MOODS, HORSE_SETTLES_TILES, type HorseCycle } from '../constants/horses'
import type { HorseFigure } from './HorseFigure'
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
 * A horse waiting where its rider left it (#888): it stands, grazes, now and then neighs, and walks off to its place when
 * the rider got off somewhere it may not stay.
 */
export class WaitingHorse {
  /** Where it stands now (tiles). */
  readonly at: Vec2
  private place: Vec2
  private mood: Mood = { cycle: HORSE_CYCLE.idle, times: 0, until: 0 }
  private lived = 0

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
    return this.at.x !== this.place.x || this.at.y !== this.place.y
  }

  /** Where the room says it waits, turned that way. */
  sendTo(place: Vec2, facing: Facing): void {
    this.place = { x: place.x, y: place.y }
    if (Math.hypot(place.x - this.at.x, place.y - this.at.y) <= HORSE_SETTLES_TILES) Object.assign(this.at, this.place)
    if (!this.isWalking) this.facing = facing
  }

  update(deltaMs: number, standOn: (at: Vec2) => Stand, isGrass: (at: Vec2) => boolean): void {
    this.lived += deltaMs
    if (this.isWalking) this.walkOn(deltaMs)
    else this.live(isGrass)
    this.figure.play(this.isWalking ? HORSE_CYCLE.walk : this.mood.cycle, this.facing)
    this.figure.advance(deltaMs)
    this.figure.place(standOn(this.at))
  }

  private walkOn(deltaMs: number): void {
    const du = this.place.x - this.at.x
    const dv = this.place.y - this.at.y
    const left = Math.hypot(du, dv)
    const step = (WALK_SPEED_TILES_PER_SECOND * deltaMs) / MS_PER_SECOND
    this.facing = facingOfTileDelta(du, dv, this.facing)
    const share = step >= left ? 1 : step / left
    this.at.x = share === 1 ? this.place.x : this.at.x + du * share
    this.at.y = share === 1 ? this.place.y : this.at.y + dv * share
    if (!this.isWalking) this.stand()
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
    if (luck < neighs.chance) this.mood = { cycle: HORSE_CYCLE.neigh, times: 1, until }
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
