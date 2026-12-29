import { isFacing, type CollisionGrid, type Facing, type HorseId, type HorseView, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { HORSE_TAKEN_MS, RUN_UP } from '../constants/horses'
import { HorseFigure } from './HorseFigure'
import type { HorseKeeper, TakenHorse } from './HorseKeeper'
import { firstStretch, horseRun, seenStretch, type HorseRun } from './runs'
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
  /** What blocks the ground, for a horse that comes running. */
  grid: () => CollisionGrid
  /** The ways onto the map (tiles): one called from another map comes in by one of them. */
  gates: readonly Vec2[]
  /** The stable's door, on the map that has it. */
  stable?: Vec2
  isInView: (at: Vec2) => boolean
  /** The server's time. */
  now: () => number
  /** A running horse's hoof came down here. */
  hoof: (at: Vec2) => void
  /** One neighs here. */
  neigh: (at: Vec2) => void
}

const facingOf = (view: HorseView): Facing => (isFacing(view.facing) ? view.facing : 'down')

/** The horses waiting on a map (#888): everybody sees each, whether its owner plays or not. */
export class WaitingHorses implements HorseKeeper {
  private readonly waiting = new Map<string, WaitingHorse>()
  /** Called away or left with Guilherme: they run off, and nobody's any more. */
  private readonly leaving = new Set<WaitingHorse>()
  /** Whose horse is somebody's to draw: ridden, or being got on or off. */
  private readonly taken = new Set<string>()
  private readonly owners = new Map<string, string>()
  /** Since when a horse still drawn is not on the room's list. */
  private readonly missingFor = new Map<string, number>()
  /** The last call of each owner's that was seen: its horse runs up once. */
  private readonly callsSeen = new Map<string, number>()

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
    const horses = this.parts.shown()
    horses?.forEach((view, owner) => this.follow(owner, view))
    for (const [owner, horse] of this.waiting) {
      if (horses && !horses.has(owner) && this.isGone(owner, deltaMs)) continue
      this.show(horse, deltaMs)
    }
    for (const horse of this.leaving) {
      this.show(horse, deltaMs)
      if (!horse.isGone) continue
      horse.figure.destroy()
      this.leaving.delete(horse)
    }
  }

  private show(horse: WaitingHorse, deltaMs: number): void {
    const { standOn, isGrass, isOutdoors, hoof, neigh } = this.parts
    const outdoors = isOutdoors()
    horse.figure.setVisible(outdoors)
    if (!outdoors) return
    horse.update(deltaMs, standOn, isGrass)
    if (horse.hoofLanded) hoof(horse.at)
    if (horse.isNeighing) neigh(horse.at)
  }

  private follow(owner: string, view: HorseView): void {
    this.missingFor.delete(owner)
    if (this.taken.has(owner)) return
    const known = this.waiting.get(owner)
    const isSame = known?.figure.horse === view.horse
    if (known && !isSame) this.sendOff(owner, known)
    const run = this.isCalledNow(owner, view) ? this.runTo(view, isSame ? known?.at : undefined) : undefined
    const horse = known && isSame ? known : this.add(owner, view)
    if (run) horse.runUp(run, view)
    else horse.sendTo(view, facingOf(view))
  }

  private add(owner: string, view: HorseView): WaitingHorse {
    const horse = new WaitingHorse(this.make(view.horse), view, facingOf(view))
    this.waiting.set(owner, horse)
    return horse
  }

  /** Somebody called it, and it is on its way: told once, and not to who comes to the map later. */
  private isCalledNow(owner: string, { cameAt }: HorseView): boolean {
    if (cameAt === (this.callsSeen.get(owner) ?? 0)) return false
    this.callsSeen.set(owner, cameAt)
    return this.parts.now() - cameAt < RUN_UP.isNewsMs
  }

  /** The way it comes by: from where it stood, out of the stable, or in by a gate far enough not to be seen there. */
  private runTo(view: HorseView, from: Vec2 | undefined): HorseRun | undefined {
    const { stable, gates, grid, isInView } = this.parts
    if (view.fromStable && stable) return horseRun(grid(), stable, view)
    const away = ({ x, y }: Vec2) => Math.hypot(x - view.x, y - view.y)
    const unseen = gates.filter((gate) => !isInView(gate)).sort((a, b) => away(a) - away(b))
    for (const start of from ? [from] : [...unseen, ...gates]) {
      const run = horseRun(grid(), start, view)
      if (run) return seenStretch(run, isInView)
    }
    return undefined
  }

  /** Off the room's list: gone with its owner, but whoever is getting on it takes it first. */
  private isGone(owner: string, deltaMs: number): boolean {
    const missing = (this.missingFor.get(owner) ?? 0) + deltaMs
    this.missingFor.set(owner, missing)
    if (missing < HORSE_TAKEN_MS) return false
    this.missingFor.delete(owner)
    this.sendOff(owner, this.waiting.get(owner)!)
    return true
  }

  /** It runs into the stable, or towards the nearest way out. */
  private sendOff(owner: string, horse: WaitingHorse): void {
    this.waiting.delete(owner)
    const { stable, gates, grid } = this.parts
    const away = ({ x, y }: Vec2) => Math.hypot(x - horse.at.x, y - horse.at.y)
    const goals = stable ? [stable] : [...gates].sort((a, b) => away(a) - away(b)).slice(0, 1)
    const run = goals.map((goal) => horseRun(grid(), { ...horse.at }, goal)).find((found) => found !== undefined)
    if (!run) return horse.figure.destroy()
    horse.figure.stopTaps()
    horse.runOff(stable ? run : firstStretch(run))
    this.leaving.add(horse)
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
