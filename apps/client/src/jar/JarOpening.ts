import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import {
  FLOCK_LIGHT,
  JAR_CREATURE,
  JAR_FLIGHT,
  JAR_LANDING,
  JAR_LAYER,
  JAR_PERCHES,
  JAR_SOUND,
  type JarSound,
} from '../constants/porchJar'
import type { FarmHud } from '../ui/FarmHud'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import type { WorldLighting } from '../world/WorldLighting'
import { JarDust } from './JarDust'
import {
  comesInAt,
  flockOf,
  homePoint,
  homeShare,
  hopsAt,
  landingNote,
  leavesAt,
  roundPoint,
  type Flock,
  type RoundPoint,
  type Spot,
} from './jarFlight'
import { drawWaiting, fireflyLight, type JarGuest } from './JarGuests'
import type { JarStand } from './JarStand'
import { playJarSounds, type PlaySound } from './playJarSounds'

/** What the show needs from the farm. */
export interface JarOpeningParts {
  scene: Phaser.Scene
  lighting: WorldLighting
  hud: FarmHud
  play: PlaySound
  farmer: {
    readonly sprite: Spot & { readonly depth: number }
    hop(look: { height: number; upMs: number; downMs: number }): void
  }
  toScreen: (world: Spot) => ScreenPoint
}

/** One of them on its way: when it leaves (its place in the row) and, once it left, where from. */
interface Flyer {
  guest: JarGuest
  order: number
  start?: { from: Spot; rises: boolean }
  dustAtMs: number
}

/** Up to here on its way to the round, one still flies over the porch; past it, before or behind the farmer. */
const JOINED_HALF = 0.5
const BESIDE_FARMER = 0.5

/**
 * The jar opens (#206): it rocks, they leave one after another, fly once round the farmer and land on the Nível ring at
 * the end of its lime, which each of them pushes on as the notes climb. Nothing waits for it: the farmer walks and works meanwhile, and
 * the flock keeps up.
 */
export class JarOpening {
  private readonly flock: Flock
  private readonly night: boolean
  private readonly startedAt: number
  private readonly dust: JarDust
  private flyers: Flyer[]
  /** The middle of those over the ground, for their light. */
  private readonly middle: Spot
  private darken: (() => void) | undefined
  private landed = 0
  /** Those in the air in the last frame, who share the dust. */
  private flying = 0
  private reachedFarmer = false
  private ended = false

  constructor(
    guests: readonly JarGuest[],
    /** The rested XP they bring, as much each. */
    private readonly xp: number,
    private readonly stand: JarStand,
    private readonly parts: JarOpeningParts,
    /** The last one landed. */
    private readonly onLanded: () => void,
  ) {
    const { scene, lighting } = parts
    this.flock = flockOf(guests.length)
    this.night = guests.some(({ creature }) => creature.night)
    this.startedAt = scene.time.now
    this.dust = new JarDust(scene, this.night)
    this.flyers = guests.map((guest, order) => ({ guest, order, dustAtMs: 0 }))
    this.middle = { ...stand.foot }
    if (this.night) this.darken = lighting.carryLights(this.middle, [{ kind: FLOCK_LIGHT, x: 0, y: 0 }])
    stand.rock()
    this.sound(JAR_SOUND.opens)
    this.sound(this.ofTheHour(JAR_SOUND.stirs))
  }

  /** So many have not left the jar yet. */
  get waiting(): number {
    return this.flyers.filter(({ start }) => !start).length
  }

  /** All landed and their dust settled. */
  get over(): boolean {
    return this.ended
  }

  /** Once a frame. */
  update(now: number): void {
    if (this.ended) return
    const age = now - this.startedAt
    this.greetFarmer(age)
    const light = fireflyLight(this.parts.lighting)
    const overGround: Spot[] = []
    let flying = 0
    for (const flyer of [...this.flyers]) {
      const since = age - leavesAt(this.flock, flyer.order)
      if (since < 0) {
        drawWaiting(flyer.guest, this.stand, now, light, age < JAR_FLIGHT.stirMs)
        continue
      }
      flying += 1
      const at = this.fly(flyer, since, now)
      if (at) overGround.push(at)
    }
    this.flying = flying
    this.moveLight(overGround)
    const dustShows = this.dust.update(now)
    if (this.flyers.length === 0 && !dustShows) this.end()
  }

  /** Ends it at once, with everything landed (the farmer left the yard). */
  finish(): void {
    if (this.ended) return
    const flewOn = this.flyers.length > 0
    for (const { guest } of this.flyers) guest.creature.destroy()
    this.flyers = []
    this.end()
    if (!flewOn) return
    this.parts.hud.holdRest(0)
    this.onLanded()
  }

  private end(): void {
    this.ended = true
    this.dust.destroy()
    this.putOutLight()
  }

  /** The first few close round the farmer: a happy hop, and a softer flutter so the flight never goes quiet. */
  private greetFarmer(age: number): void {
    const at = hopsAt(this.flock)
    if (this.reachedFarmer || at === undefined || age < at) return
    this.reachedFarmer = true
    this.parts.farmer.hop(JAR_FLIGHT.hop)
    this.sound(this.ofTheHour(JAR_SOUND.round))
  }

  /** Moves one that left `since` ms ago; where it is while still over the ground. */
  private fly(flyer: Flyer, since: number, now: number): Spot | undefined {
    const { creature, manner } = flyer.guest
    const { farmer, hud, scene, toScreen } = this.parts
    flyer.start ??= this.startOf(flyer)
    const point = roundPoint(since, flyer.start, farmer.sprite, manner, this.flock)
    const bob = this.night ? 0 : Math.sin(now / JAR_CREATURE.bob.everyMs + manner.phase * 20) * JAR_CREATURE.bob.px
    const share = homeShare(since, this.flock)
    creature.setVisible(true).fly(now)
    if (share > 0) {
      const home = homePoint(share, toScreen(point), hud.limeEnd(), manner, scene.cameras.main.zoom)
      creature.onScreen(JAR_LAYER.flock).moveTo(home.x, home.y + bob, home.scale)
    } else creature.overGround(this.depthOf(point)).moveTo(point.x, point.y + bob)
    if (now >= flyer.dustAtMs) {
      flyer.dustAtMs = now + this.dust.everyMs(this.flying)
      this.dust.leave(creature.spot.x, creature.spot.y, share > 0, now)
    }
    if (share >= 1) this.land(flyer)
    return share > 0 ? undefined : point
  }

  /** It leaves from where it sits, or comes in from past the edge of the view the porch is behind. */
  private startOf({ guest, order }: Flyer): { from: Spot; rises: boolean } {
    const { foot } = this.stand
    const mouth = { x: foot.x, y: foot.y + JAR_PERCHES.mouth.y }
    const edge = comesInAt(order, mouth, this.parts.scene.cameras.main.worldView)
    return edge ? { from: edge, rises: false } : { from: guest.creature.spot, rises: true }
  }

  private depthOf({ joined, before }: RoundPoint): number {
    if (joined < JOINED_HALF) return this.stand.leavingDepth
    return this.parts.farmer.sprite.depth + (before ? BESIDE_FARMER : -BESIDE_FARMER)
  }

  private land(flyer: Flyer): void {
    const { hud, play } = this.parts
    const { count, everyMs } = this.flock
    this.flyers.splice(this.flyers.indexOf(flyer), 1)
    flyer.guest.creature.destroy()
    this.landed += 1
    hud.holdRest(this.xp * (1 - this.landed / count), Math.max(JAR_LANDING.growMs, everyMs))
    const { notes, gain } = JAR_LANDING
    const note = landingNote(this.landed, count, notes)
    if (note !== undefined) play(SOUND.xpIn, note, count >= gain.manyFrom ? gain.many : gain.few)
    if (this.landed < count) return
    hud.pulseLevel()
    this.sound(JAR_SOUND.lastLands)
    this.onLanded()
  }

  private moveLight(overGround: readonly Spot[]): void {
    if (overGround.length === 0) {
      // None has left yet: it waits over the jar. All are on the HUD: the ground is dark again.
      if (this.waiting === 0) this.putOutLight()
      return
    }
    const mean = (of: (spot: Spot) => number) => overGround.reduce((sum, spot) => sum + of(spot), 0) / overGround.length
    this.middle.x = mean(({ x }) => x)
    this.middle.y = mean(({ y }) => y) + JAR_FLIGHT.lightBelow
  }

  private putOutLight(): void {
    this.darken?.()
    this.darken = undefined
  }

  private ofTheHour<T>({ day, night }: { day: T; night: T }): T {
    return this.night ? night : day
  }

  private sound(sounds: readonly JarSound[]): void {
    playJarSounds(this.parts.scene, sounds, this.parts.play)
  }
}
