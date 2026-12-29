import { isFacing, type Facing, type HorseId, type HorseView, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { HORSE_TAKEN_MS } from '../constants/horses'
import { HorseFigure } from './HorseFigure'
import type { HorseKeeper, TakenHorse } from './HorseKeeper'
import type { Stand } from './Saddle'
import { WaitingHorse } from './WaitingHorse'

/** The map key the room keeps its waiting horses under, by their owner's player id. */
type HorsesOfRoom = ReadonlyMap<string, HorseView>

const NONE: HorsesOfRoom = new Map()

export interface WaitingHorsesParts {
  scene: Phaser.Scene
  /** The room's word on who waits where. */
  shown: () => HorsesOfRoom | undefined
  /** Where a ground point (tiles) is drawn on this map. */
  standOn: (at: Vec2) => Stand
  isGrass: (at: Vec2) => boolean
  /** Whether the ground is on show: in a building it is not. */
  isOutdoors: () => boolean
  /** A picture that takes taps now, or no more. */
  tappable: (figure: HorseFigure) => void
}

const facingOf = (view: HorseView): Facing => (isFacing(view.facing) ? view.facing : 'down')

/** The horses waiting on a map (#888): everybody sees each, whether its owner plays or not. */
export class WaitingHorses implements HorseKeeper {
  private readonly waiting = new Map<string, WaitingHorse>()
  /** Whose horse is somebody's to draw: ridden, or being got on or off. */
  private readonly taken = new Set<string>()
  private readonly owners = new Map<string, string>()
  /** Since when a horse still drawn is not on the room's list. */
  private readonly missingFor = new Map<string, number>()

  constructor(private readonly parts: WaitingHorsesParts) {}

  /** Those drawn waiting, by their owner's player id. */
  get all(): ReadonlyMap<string, WaitingHorse> {
    return this.waiting
  }

  /** Where the room says each waits, by its owner's player id. */
  get places(): HorsesOfRoom {
    return this.parts.shown() ?? NONE
  }

  update(deltaMs: number): void {
    const { shown, standOn, isGrass, isOutdoors } = this.parts
    const horses = shown()
    horses?.forEach((view, owner) => this.follow(owner, view))
    const outdoors = isOutdoors()
    for (const [owner, horse] of this.waiting) {
      if (horses && !horses.has(owner) && this.isGone(owner, deltaMs)) continue
      horse.figure.setVisible(outdoors)
      if (outdoors) horse.update(deltaMs, standOn, isGrass)
    }
  }

  private follow(owner: string, view: HorseView): void {
    this.missingFor.delete(owner)
    if (this.taken.has(owner)) return
    const known = this.waiting.get(owner)
    if (known?.figure.horse === view.horse) {
      known.sendTo(view, facingOf(view))
      return
    }
    known?.figure.destroy()
    this.waiting.set(owner, new WaitingHorse(this.make(view.horse), view, facingOf(view)))
  }

  /** Off the room's list: gone at once with its owner, but whoever is getting on it takes it first. */
  private isGone(owner: string, deltaMs: number): boolean {
    const missing = (this.missingFor.get(owner) ?? 0) + deltaMs
    this.missingFor.set(owner, missing)
    if (missing < HORSE_TAKEN_MS) return false
    this.missingFor.delete(owner)
    this.waiting.get(owner)?.figure.destroy()
    this.waiting.delete(owner)
    return true
  }

  private make(horse: HorseId): HorseFigure {
    const figure = new HorseFigure(this.parts.scene, horse)
    this.parts.tappable(figure)
    return figure
  }

  take(rider: string, horse: HorseId): TakenHorse {
    const waiting = this.waiting.get(rider)
    this.waiting.delete(rider)
    this.missingFor.delete(rider)
    this.taken.add(rider)
    if (waiting?.figure.horse === horse) return { figure: waiting.figure, at: { ...waiting.at } }
    waiting?.figure.destroy()
    return { figure: this.make(horse), at: undefined }
  }

  leave(rider: string, figure: HorseFigure, at: Vec2): void {
    this.taken.delete(rider)
    this.waiting.get(rider)?.figure.destroy()
    this.waiting.set(rider, new WaitingHorse(figure, at, figure.facingNow))
  }

  forget(rider: string): void {
    this.taken.delete(rider)
  }

  /** The last name known of the owner of a horse on the map. */
  ownerName(owner: string): string {
    const name = this.parts.shown()?.get(owner)?.owner ?? this.owners.get(owner) ?? ''
    this.owners.set(owner, name)
    return name
  }

  placeOf(rider: string): Vec2 | undefined {
    return this.parts.shown()?.get(rider)
  }
}
