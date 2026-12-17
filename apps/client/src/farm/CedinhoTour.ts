import {
  FARM_COMMAND,
  TOUR_STEP,
  VILLAGE_NPCS,
  tileToWorld,
  vec2,
  type EpochMs,
  type FieldOrigin,
  type TourStep,
} from '@ff2/shared'
import Phaser from 'phaser'
import { VILLAGE_NPC_VOICE } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { TOUR_FEEL, TOUR_HAND_DEPTH_UNDER_BUBBLES, TOUR_LINES, TOUR_SKIP_LABEL } from '../constants/tour'
import { UI_DEPTH } from '../constants/ui'
import { NPC_TALK_DEPTH_OVER_UI } from '../constants/village'
import type { PlayerStore } from '../state/PlayerStore'
import type { DialogBox } from '../ui/DialogBox'
import { PaperButton } from '../ui/kit/PaperButton'
import { PointingHand } from '../ui/PointingHand'
import { openSpeechBox } from '../ui/speechBox'
import { tourTarget } from './tourTarget'

const CELL_CENTRE = 0.5
/** Over the speech box, which is over the HUD. */
const SKIP_DEPTH = UI_DEPTH + NPC_TALK_DEPTH_OVER_UI + 2

export interface CedinhoTourParts {
  scene: Phaser.Scene
  store: PlayerStore
  /** Whether a cell's soil is tilled now (the ground: the map tills the garden). */
  isTilled: (u: number, v: number) => boolean
  /** The back-left corner of the farm's field (the garden is measured from it). */
  fieldOrigin: FieldOrigin
  /** Where a piece of the map stands, by name (the well, the shipping box): its foot (tiles) and its picture. */
  piece: (piece: string) => { foot: { x: number; y: number }; image: Phaser.GameObjects.Image } | undefined
  /** The top of the HUD's bottom row (the Bolsa, the tool chip): the box stays above it, so both keep working. */
  hudBottomRowTop: () => number
  /** Sends "Pular" to the server. */
  skip: () => void
  play: (id: string, semitones?: number) => void
  /** Something else holds the screen (a sheet, a menu, the level-up show, Danilo): the tour steps aside meanwhile. */
  quiet: () => boolean
}

/**
 * Tio Cedinho's first-day tour on the owner's farm (#137): his speech box with the step's line and a Pular button,
 * and a hand pointing at where to do it. The doc's tour step (moved on by the server's rules) says what to show; the
 * box stays until the player does the step, then the next opens a moment after the action lands.
 */
export class CedinhoTour {
  private box: DialogBox | undefined
  private skipButton: PaperButton | undefined
  private readonly hand: PointingHand
  /** The step whose box is on show (or about to open); undefined while nothing is shown. */
  private shownStep: TourStep | undefined
  private opening: Phaser.Time.TimerEvent | undefined
  private started = false
  private hidden = false
  private readonly scratch = vec2()

  constructor(private readonly parts: CedinhoTourParts) {
    this.hand = new PointingHand(parts.scene, DEPTH.bubbles - TOUR_HAND_DEPTH_UNDER_BUBBLES)
    const stopWatching = parts.store.watch(
      (doc) => doc.tour.step,
      (step) => this.stepChanged(step),
    )
    parts.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopWatching()
      this.destroy()
    })
  }

  /** The step on show, for scripted checks; undefined while nothing is. */
  get step(): TourStep | undefined {
    return this.box ? this.shownStep : undefined
  }

  get handVisible(): boolean {
    return this.hand.visible
  }

  /** Where the hand's fingertip rests (world px). */
  get handTip(): { x: number; y: number } {
    return this.hand.tip
  }

  /** The Pular button's middle on the screen while it shows. */
  skipCentre(): { x: number; y: number } | undefined {
    return this.box && !this.hidden ? this.skipPosition() : undefined
  }

  /** Whether a tapped object belongs to the tour (its box or its button): the farm leaves that tap alone. */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (this.box?.owns(gameObject) ?? false) || (this.skipButton?.owns(gameObject) ?? false)
  }

  /** Once the farm is on screen (the loading is over): the step the player is at opens. */
  start(): void {
    this.started = true
    this.open(this.parts.store.doc.tour.step)
  }

  /** Every frame: steps aside while something else holds the screen. */
  update(): void {
    const hidden = this.parts.quiet()
    if (hidden === this.hidden) return
    this.hidden = hidden
    this.box?.container.setVisible(!hidden)
    this.skipButton?.setVisible(!hidden)
    if (hidden) this.hand.hide()
    else this.refresh()
  }

  /** The doc changed or time passed: the hand follows its target (a new cell, the well once the can is empty). */
  refresh(now: EpochMs = this.parts.store.now()): void {
    if (!this.box || this.hidden || this.shownStep === undefined) return
    const { store, fieldOrigin, isTilled } = this.parts
    const target = tourTarget(this.shownStep, store.doc, fieldOrigin, now, isTilled)
    const spot = target && this.spotOf(target)
    if (spot) this.hand.pointAt(spot.x, spot.y)
    else this.hand.hide()
  }

  private stepChanged(step: TourStep): void {
    if (!this.started || step === this.shownStep) return
    this.close()
    if (TOUR_LINES[step] === undefined) return
    this.shownStep = step
    this.opening = this.parts.scene.time.delayedCall(TOUR_FEEL.nextStepMs, () => this.open(step))
  }

  private open(step: TourStep): void {
    this.opening = undefined
    const line = TOUR_LINES[step]
    if (line === undefined || step === TOUR_STEP.done) return
    const { scene, play } = this.parts
    this.shownStep = step
    const bottom = this.parts.hudBottomRowTop() - TOUR_FEEL.boxOverHud
    const box = openSpeechBox(scene, VILLAGE_NPCS.cedinho.name, VILLAGE_NPC_VOICE.cedinho, play, bottom)
    // The line stays until the step is done: the last tap only finishes the typing.
    box.say([line], () => {})
    // A line longer than the box turns its pages by itself and rests on the last, which names the action.
    box.whileSpeaking((speaking) => {
      if (!speaking && box.hasNextPage) scene.time.delayedCall(TOUR_FEEL.pageHoldMs, () => this.turnPage(box))
    })
    this.box = box
    this.skipButton = new PaperButton(scene, TOUR_SKIP_LABEL, SKIP_DEPTH, () => this.parts.skip())
    const { x, y } = this.skipPosition()
    this.skipButton.setCentre(x, y)
    this.hidden = false
    this.update()
    this.refresh()
  }

  private turnPage(box: DialogBox): void {
    if (this.box === box && box.hasNextPage) box.advance()
  }

  /** The button hangs over the box's top edge, near its right corner. */
  private skipPosition(): { x: number; y: number } {
    const bounds = this.box!.bounds()
    const button = this.skipButton
    const halfWidth = (button?.width ?? 0) / 2
    return { x: Math.round(bounds.right - TOUR_FEEL.skipInset - halfWidth), y: Math.round(bounds.top) }
  }

  /** Where the fingertip points: a cell's middle on the ground, or over a piece's foot at its picture's top. */
  private spotOf(target: NonNullable<ReturnType<typeof tourTarget>>): { x: number; y: number } | undefined {
    if (target.kind === 'cell') return tileToWorld(target.u + CELL_CENTRE, target.v + CELL_CENTRE, this.scratch)
    const piece = this.parts.piece(target.piece)
    if (!piece) return undefined
    const foot = tileToWorld(piece.foot.x, piece.foot.y, this.scratch)
    return { x: foot.x, y: piece.image.getTopCenter().y ?? piece.image.y }
  }

  private close(): void {
    this.opening?.remove()
    this.opening = undefined
    this.box?.container.destroy()
    this.box = undefined
    this.skipButton?.destroy()
    this.skipButton = undefined
    this.shownStep = undefined
    this.hand.hide()
  }

  private destroy(): void {
    this.close()
    this.hand.destroy()
  }
}

/** The command "Pular" sends. */
export const SKIP_TOUR_COMMAND = { type: FARM_COMMAND.skipTour } as const
