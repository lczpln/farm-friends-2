import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { NAME_TIMES } from '../constants/nameTags'
import { listenForTaps } from '../input/TapToWalk'
import { prefersReducedMotion } from '../ui/kit/feel'
import { onScreenPixel } from '../world/viewWindow'
import { tappedAmong, touches, type Box, type NameBody } from './nameBox'
import { NameMotion, type NamePerson, type ShownName } from './NameMotion'
import { NameTag, type VoiceMark } from './NameTag'
import { paintName } from './paintName'

/** A player drawn on the map whose name shows. */
export interface NamedFigure extends NameBody {
  readonly name: string
  /** Their name is off for now. */
  readonly silent: boolean
}

/** What the names keep off: who else stands there, and what else hangs over the map. */
export interface NameSurroundings {
  readonly bodies: NameBody[]
  readonly boxes: Box[]
  /** Where the local player stands (world px): the nearest names go first. */
  player?: { readonly x: number; readonly y: number }
}

export interface NameNeighbour {
  appendToNames(around: NameSurroundings): void
}

/** People this far out of the view still count (art px), so a name is there as they come in. */
const VIEW_MARGIN = 80

interface Voice {
  mark: VoiceMark
  /** The last moment they spoke. */
  spokeAt: number
}

/**
 * The names of the other players on a map (#692): each on a small chip by its owner, that finds a clear place in a
 * crowd or goes while there is none. Who speaks wears a lime chip; a tap on somebody shows their name for a while.
 */
export class PlayerNames {
  private readonly graphics: Phaser.GameObjects.Graphics
  private readonly tags = new Map<string, NameTag>()
  private readonly motion = new NameMotion()
  private readonly voices = new Map<string, Voice>()
  private readonly neighbours: NameNeighbour[] = []
  /** What was laid over the map since the last frame (the bar of a theft). */
  private covers: Box[] = []
  private shown: readonly ShownName[] = []
  private figures: readonly NamedFigure[] = []
  private tapped: { id: string; until: number } | undefined
  private now = 0

  constructor(private readonly scene: Phaser.Scene) {
    this.graphics = scene.add.graphics().setDepth(DEPTH.names - 1)
    listenForTaps(scene, (x, y, over) => {
      if (!over.some(isOnScreen)) this.tapAt(x, y)
    })
  }

  /** From now on the names keep off this one too. */
  keepOff(neighbour: NameNeighbour): void {
    this.neighbours.push(neighbour)
  }

  /** Keeps the names off a box (world px) in the next frame. */
  keepOffBox(box: Box): void {
    this.covers.push(box)
  }

  update(figures: readonly NamedFigure[], now: number): void {
    const { worldView: view, zoom } = this.scene.cameras.main
    const scale = 1 / zoom
    this.now = now
    this.figures = figures
    this.dropGone(figures)
    const around: NameSurroundings = { bodies: [], boxes: this.covers }
    for (const neighbour of this.neighbours) neighbour.appendToNames(around)
    this.covers = []
    const near = figures.filter((figure) => isInView(figure, view))
    this.shown = this.motion.update({
      now,
      scale,
      people: near.map((figure) => this.personOf(figure, scale, now)),
      bystanders: around.bodies,
      obstacles: around.boxes,
      from: around.player ?? { x: view.centerX, y: view.centerY },
      still: prefersReducedMotion(),
    })
    this.draw(near, view, zoom)
  }

  /** Shows on a player's chip whether they speak or are muted; its tap runs `onTap` once they have spoken here. */
  setVoice(id: string, mark: VoiceMark, onTap: () => void): void {
    this.tags.get(id)?.setVoice(mark, onTap)
    const voice = this.voices.get(id)
    const spokeAt = mark === 'speaking' ? this.now : (voice?.spokeAt ?? -Infinity)
    if (voice) Object.assign(voice, { mark, spokeAt })
    else this.voices.set(id, { mark, spokeAt })
  }

  voiceOf(id: string): VoiceMark {
    return this.voices.get(id)?.mark ?? 'off'
  }

  /** Whether a game object is a name chip that takes taps. */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    for (const tag of this.tags.values()) if (tag.owns(gameObject)) return true
    return false
  }

  /** Where a player's chip is (world px); undefined while it shows nowhere. */
  chipOf(id: string): Box | undefined {
    return this.shown.find((name) => name.id === id)?.chip
  }

  /** A tap on somebody shows their name for a while, whatever stands around. */
  private tapAt(x: number, y: number): void {
    const hit = tappedAmong(this.figures, x, y)
    if (hit) this.tapped = { id: hit.id, until: this.now + NAME_TIMES.tappedShows }
  }

  private personOf(figure: NamedFigure, scale: number, now: number): NamePerson {
    const { size } = this.tagOf(figure)
    return {
      id: figure.id,
      x: figure.x,
      y: figure.y,
      head: figure.head,
      moving: figure.moving,
      named: figure.named,
      silent: figure.silent,
      width: size.width * scale,
      height: size.height * scale,
      speaking: now - (this.voices.get(figure.id)?.spokeAt ?? -Infinity) < NAME_TIMES.speakerHolds,
      tapped: this.tapped?.id === figure.id && now < this.tapped.until,
    }
  }

  private tagOf(figure: NamedFigure): NameTag {
    let tag = this.tags.get(figure.id)
    if (!tag) {
      tag = new NameTag(this.scene, figure.name)
      this.tags.set(figure.id, tag)
    }
    return tag
  }

  private draw(figures: readonly NamedFigure[], view: Phaser.Geom.Rectangle, zoom: number): void {
    const scale = 1 / zoom
    // Whole pixels of the screen, or the small letters would lose rows as the camera glides.
    const snapX = (x: number) => onScreenPixel(x, view.x, zoom)
    const snapY = (y: number) => onScreenPixel(y, view.y, zoom)
    this.graphics.clear()
    const drawn = new Set<string>()
    for (const { id, chip, string, under, alpha } of this.shown) {
      const tag = this.tags.get(id)
      const figure = figures.find((one) => one.id === id)
      if (!tag || !figure || alpha <= 0) continue
      drawn.add(id)
      const left = snapX(chip.left)
      const top = snapY(chip.top)
      const box = { left, top, right: left + chip.right - chip.left, bottom: top + chip.bottom - chip.top }
      paintName(
        this.graphics,
        {
          chip: box,
          string: string && { ...string, top: box.bottom, bottom: snapY(string.bottom) },
          under,
          ownerX: snapX(figure.x),
          speaking: tag.voice === 'speaking',
          alpha,
        },
        scale,
      )
      tag.place(box, scale, alpha)
    }
    for (const [id, tag] of this.tags) if (!drawn.has(id)) tag.hide()
  }

  private dropGone(figures: readonly NamedFigure[]): void {
    const present = new Set(figures.map((figure) => figure.id))
    for (const [id, tag] of this.tags) {
      if (present.has(id)) continue
      tag.destroy()
      this.tags.delete(id)
      this.voices.delete(id)
    }
  }
}

/** Whether an object stands on the screen, not in the world: a tap on it is not a tap on who is behind. */
const isOnScreen = (object: Phaser.GameObjects.GameObject): boolean =>
  (object as Partial<Phaser.GameObjects.Components.ScrollFactor>).scrollFactorX === 0

const isInView = (figure: NamedFigure, view: Phaser.Geom.Rectangle): boolean =>
  touches(
    { left: figure.x, right: figure.x, top: figure.y - figure.head, bottom: figure.y },
    {
      left: view.left - VIEW_MARGIN,
      right: view.right + VIEW_MARGIN,
      top: view.top - VIEW_MARGIN,
      bottom: view.bottom + VIEW_MARGIN,
    },
  )
