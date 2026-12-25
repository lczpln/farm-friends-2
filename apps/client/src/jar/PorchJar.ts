import { FARM_COMMAND, jarCreatures, jarXp } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { JAR_LANDING, JAR_LAYER, JAR_NOTE, JAR_SOUND, JAR_TEXT, JAR_TOLD, PORCH_JAR } from '../constants/porchJar'
import type { Player } from '../entities/Player'
import type { FarmSession } from '../farm/FarmSession'
import type { ScreenSpace } from '../farm/ScreenSpace'
import type { FarmHud } from '../ui/FarmHud'
import { formatReis } from '../ui/formatReis'
import { prefersReducedMotion } from '../ui/kit/feel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { TagNote, type TagWords } from '../ui/kit/TagNote'
import type { WorldLighting } from '../world/WorldLighting'
import { JarGuests } from './JarGuests'
import { JarOpening } from './JarOpening'
import { JarStand } from './JarStand'
import { playJarSounds, type PlaySound } from './playJarSounds'

export interface PorchJarParts {
  scene: Phaser.Scene
  /** The farmhouse, on whose porch it stands. */
  house: Phaser.GameObjects.Image
  lighting: WorldLighting
  /** The farm's owner, whose hours away it holds; a visitor sees it empty. */
  owner?: {
    session: FarmSession
    hud: FarmHud
    audio: GameAudio
    player: Player
    space: ScreenSpace
    /** The farmer is out in the yard. */
    outdoors: () => boolean
    /** Nothing else holds the screen: no sheet, bubbles, note or show. */
    quiet: () => boolean
  }
}

type Owner = NonNullable<PorchJarParts['owner']>

/** What scripted checks read of the jar. */
export interface PorchJarState {
  /** Its middle on the screen. */
  centre: ScreenPoint
  /** So many wait in it, and whether they are flying to the ring. */
  waiting: number
  opening: boolean
  /** What a tap on it said, and what its first opening told, while on the screen. */
  note: string | null
  told: string | null
}

/**
 * The jar on the farmhouse porch (#206): a butterfly or a firefly for every hour away or in bed. As the owner comes home,
 * or out of the house, it opens by itself (Lucas 2026-12-24) and gives them to the Nível ring; a tap on it says what they
 * do. The first time ever, a paper under the medal says it unasked.
 */
export class PorchJar {
  private readonly stand: JarStand
  private readonly guests: JarGuests
  private readonly note: TagNote | undefined
  private readonly told: TagNote | undefined
  private opening: JarOpening | undefined
  private night = false
  /** When something last held the screen. */
  private busyAt: number

  constructor(private readonly parts: PorchJarParts) {
    const { scene, house, lighting, owner } = parts
    this.stand = new JarStand(scene, house, lighting)
    this.guests = new JarGuests(scene, this.stand, lighting)
    this.busyAt = scene.time.now
    if (!owner) return
    this.stand.glass.setInteractive()
    const hudBottom = () => owner.hud.bottom
    this.note = new TagNote(scene, hudBottom, JAR_NOTE)
    this.told = new TagNote(scene, hudBottom, { layer: JAR_LAYER.told, holdMs: JAR_TOLD.holdMs, staysOnTap: true })
  }

  /** It is about to open, opening, or telling what it gives, in the yard: others with something to say wait for it. */
  get takesStage(): boolean {
    const isDue = this.guests.count > 0 && this.parts.owner?.outdoors()
    return isDue || this.opening !== undefined || !!this.told?.shown
  }

  /** Undefined on a friend's farm. */
  get state(): PorchJarState | undefined {
    const { owner } = this.parts
    if (!owner) return undefined
    const { x, y } = this.stand.foot
    return {
      centre: owner.space.toScreen({ x, y: y + PORCH_JAR.top / 2 }),
      waiting: this.waiting,
      opening: this.opening !== undefined,
      note: this.note?.shown?.name ?? null,
      told: this.told?.shown?.name ?? null,
    }
  }

  /** Once a frame. */
  update(): void {
    this.stand.update(this.night ? this.waiting : 0)
    const { owner, scene } = this.parts
    if (!owner) return
    const now = scene.time.now
    const outdoors = owner.outdoors()
    if (this.opening) this.playOn(this.opening, now, outdoors)
    else this.wait(owner, now, outdoors)
  }

  /** Whether it is what lies under the finger: it stands before the house door, which then takes no tap. */
  isUnder(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    return !!this.parts.owner?.outdoors() && over.includes(this.stand.glass)
  }

  /** A tap on what is under the finger. True when it was the jar's. */
  tap(over: readonly Phaser.GameObjects.GameObject[]): boolean {
    const { owner } = this.parts
    if (!owner || !this.isUnder(over)) return false
    // They are already on their way: the ring answers.
    if (this.opening) return true
    if (this.guests.count > 0) this.open(owner)
    else this.say(owner)
    return true
  }

  /** So many are still in it. */
  private get waiting(): number {
    return this.opening?.waiting ?? this.guests.count
  }

  private playOn(opening: JarOpening, now: number, outdoors: boolean): void {
    if (outdoors) opening.update(now)
    else opening.finish()
    if (opening.over) this.opening = undefined
  }

  private wait(owner: Owner, now: number, outdoors: boolean): void {
    const waiting = jarCreatures(owner.session.store.doc.progress.jar)
    const { isNight } = owner.hud
    // A harvest pours a jar that is still closed: those on the porch then wait for the show all the same.
    if (waiting > this.guests.count || isNight !== this.night) {
      this.night = isNight
      this.guests.settle(Math.max(waiting, this.guests.count), isNight)
    }
    this.guests.update(now, outdoors)
    if (!outdoors || !owner.quiet()) this.busyAt = now
    if (this.guests.count > 0 && now - this.busyAt >= PORCH_JAR.quietMs) this.open(owner)
  }

  private open(owner: Owner): void {
    const { session, hud, audio, player, space } = owner
    const { scene, lighting } = this.parts
    const { progress } = session.store.doc
    const xp = jarXp(progress)
    const tells = xp > 0 && !progress.jar.told
    if (xp > 0) {
      // What they bring is in the doc at once; the ring waits for each of them to land.
      hud.holdRest(xp)
      session.run({ type: FARM_COMMAND.openJar })
    }
    const play: PlaySound = (id, semitones, gain) => audio.play(id, semitones, gain)
    if (prefersReducedMotion()) {
      this.guests.settle(0, this.night)
      hud.holdRest(0)
      play(SOUND.xpIn, JAR_LANDING.notes.at(-1), JAR_LANDING.gain.few)
      if (tells) this.tell(owner)
      return
    }
    const landed = () => {
      if (tells) scene.time.delayedCall(JAR_TOLD.afterMs, () => this.tell(owner))
    }
    this.opening = new JarOpening(
      this.guests.takeOff(),
      xp,
      this.stand,
      { scene, lighting, hud, play, farmer: player, toScreen: (world) => space.toScreen(world) },
      landed,
    )
  }

  /** The first jar ever: a paper hung from the medal says what the ring's lime does. */
  private tell({ hud, audio }: Owner): void {
    const { x, y } = hud.levelCentre()
    const below = { x, y: y + JAR_TOLD.below }
    this.told?.show({ ...JAR_TEXT.told, locked: false }, below, below)
    this.play(JAR_SOUND.told, audio)
  }

  /** An empty jar was tapped: how much bonus is left, or how it fills. */
  private say({ session, hud, audio, space }: Owner): void {
    this.stand.rock()
    this.play(JAR_SOUND.tapped, audio)
    const { x, y } = this.stand.foot
    const left = Math.round(session.store.doc.progress.restedXp)
    const words: Omit<TagWords, 'locked'> =
      left > 0
        ? { name: JAR_TEXT.bonus.name, line: JAR_TEXT.bonus.left(formatReis(left)) }
        : JAR_TEXT.empty[hud.isNight ? 'night' : 'day']
    const at = (above: number) => space.toScreen({ x, y: y + above })
    this.note?.show({ ...words, locked: false }, at(PORCH_JAR.top), at(PORCH_JAR.bottom))
  }

  private play(sounds: Parameters<typeof playJarSounds>[1], audio: GameAudio): void {
    playJarSounds(this.parts.scene, sounds, (id, semitones, gain) => audio.play(id, semitones, gain))
  }
}
