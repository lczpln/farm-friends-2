import {
  FARM_PIECE,
  gardenOrigin,
  FARM_COMMAND,
  TILE_HEIGHT,
  TILE_WIDTH,
  TOUR_STEP,
  VILLAGE_NPCS,
  tileToWorld,
  vec2,
  type EpochMs,
  type FieldOrigin,
  type TourStep,
} from '@ff2/shared'
import Phaser from 'phaser'
import type { SpeechPlay } from '../audio/dialogVoice'
import { VILLAGE_NPC_VOICE } from '../constants/audio'
import { DEPTH } from '../constants/depth'
import { TAP_OUTLINE } from '../constants/interaction'
import { TOUR_FEEL, TOUR_HAND_DEPTH_UNDER_BUBBLES, TOUR_LINES, TOUR_SKIP_LABEL } from '../constants/tour'
import { UI_DEPTH } from '../constants/ui'
import { NPC_TALK_DEPTH_OVER_UI } from '../constants/village'
import type { PlayerStore } from '../state/PlayerStore'
import type { DialogBox } from '../ui/DialogBox'
import { PaperButton } from '../ui/kit/PaperButton'
import { PointingHand } from '../ui/PointingHand'
import { openSpeechBox } from '../ui/speechBox'
import { paintDiamondTexture } from '../work/workMarkTextures'
import { TourGlance, type TourGlanceParts } from './TourGlance'
import { tourTarget, type TourTarget } from './tourTarget'

const CELL_CENTRE = 0.5
/** Over the speech box, which is over the HUD. */
const SKIP_DEPTH = UI_DEPTH + NPC_TALK_DEPTH_OVER_UI + 2
/** The pointed cell's ring lies on the ground with the other cell marks, just over them. */
const RING_DEPTH = DEPTH.groundMarkers + 0.5

interface WorldPoint {
  x: number
  y: number
}

export interface CedinhoTourParts {
  scene: Phaser.Scene
  store: PlayerStore
  /** The back-left corner of the farm's field (the garden is measured from it). */
  fieldOrigin: FieldOrigin
  /** Whether a cell's soil is tilled now (the ground: the map tills the garden). */
  isTilled: (u: number, v: number) => boolean
  /** Where a piece of the map stands, by name (the well, the shipping box): its foot (tiles) and its picture. */
  piece: (piece: string) => { foot: WorldPoint; image: Phaser.GameObjects.Image } | undefined
  /** The farmer's foot in the world (px): the hand steps aside rather than cover them. */
  farmerFoot: () => WorldPoint
  /** The top of the HUD's bottom row (the Bolsa, the tool chip): the box stays above it, so both keep working. */
  hudBottomRowTop: () => number
  /** Sends "Pular" to the server. */
  skip: () => void
  play: SpeechPlay
  /** Something else holds the screen (bubbles, a sheet, a menu, a show, Danilo): the tour steps aside meanwhile. */
  quiet: () => boolean
  /** How the tour borrows the view to show what is off the screen. */
  view: TourGlanceParts
}

/**
 * Tio Cedinho's first-day tour on the owner's farm (#137): his speech box with the step's line and a Pular button,
 * a hand pointing at where to do it and a breathing ring on the ground there; the view goes to the shipping box and back. The doc's tour step (moved on
 * by the server's rules) says what to show. A tap closes the line once read (#657); the button and the hand stay until
 * the player does the step, then the next opens a moment after the action lands.
 */
export class CedinhoTour {
  /** The step's line, until the player taps it closed. */
  private box: DialogBox | undefined
  /** The last box shown, kept after it closes: the tap that closed it still reaches the farm after the box. */
  private lastBox: DialogBox | undefined
  /** On show for the whole step, also after its line is closed. */
  private skipButton: PaperButton | undefined
  private readonly hand: PointingHand
  private readonly ring: Phaser.GameObjects.Image
  /** The step on show (or about to open); undefined while nothing is shown. */
  private shownStep: TourStep | undefined
  private opening: Phaser.Time.TimerEvent | undefined
  private started = false
  private hidden = false
  /** The bottom edge of the box and its button, and the box's right edge, as last placed. */
  private boxBottom = 0
  private boxRight = 0
  /** Where the hand points now (world px), and whether that is a cell (the farmer may stand on it). */
  private readonly spot = vec2()
  /** The middle of the ring on the ground: the pointed cell's, or a piece's foot. */
  private readonly ringSpot = vec2()
  private spotIsCell = false
  /** The ring is one tile: it goes round a cell or the shipping box, not under the wider well. */
  private ringShown = false
  private readonly scratch = vec2()
  private readonly glance: TourGlance

  constructor(private readonly parts: CedinhoTourParts) {
    const { scene } = parts
    this.glance = new TourGlance(parts.view)
    this.hand = new PointingHand(scene, DEPTH.bubbles - TOUR_HAND_DEPTH_UNDER_BUBBLES)
    paintDiamondTexture(
      scene,
      TAP_OUTLINE.cellKey,
      { width: TILE_WIDTH, height: TILE_HEIGHT, ...TAP_OUTLINE.cellShape },
      TAP_OUTLINE,
    )
    this.ring = scene.add.image(0, 0, TAP_OUTLINE.cellKey).setDepth(RING_DEPTH).setVisible(false)
    scene.tweens.add({
      targets: this.ring,
      alpha: TOUR_FEEL.ringMinAlpha,
      duration: TOUR_FEEL.ringPulseMs / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
    const stopWatching = parts.store.watch(
      (doc) => doc.tour.step,
      (step) => this.stepChanged(step),
    )
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopWatching()
      this.destroy()
    })
  }

  /** The step on show, for scripted checks; undefined while nothing is. */
  get step(): TourStep | undefined {
    return this.skipButton ? this.shownStep : undefined
  }

  get handVisible(): boolean {
    return this.hand.visible
  }

  /** The view is at the shipping box, sent by the tour. */
  get guidesView(): boolean {
    return this.glance.guidesView
  }

  /** The Pular button's middle on the screen while it shows. */
  skipCentre(): WorldPoint | undefined {
    return this.skipButton && !this.hidden ? this.skipPosition() : undefined
  }

  /** Whether a tapped object belongs to the tour (its box or its button): the farm leaves that tap alone. */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (this.lastBox?.owns(gameObject) ?? false) || (this.skipButton?.owns(gameObject) ?? false)
  }

  /** The farm is on screen (the loading is over) with no show going on: the step the player is at opens, once. */
  start(): void {
    if (this.started) return
    this.started = true
    this.open(this.parts.store.doc.tour.step)
  }

  /** Every frame: steps aside while something else holds the screen, keeps clear of the HUD row and the farmer. */
  update(deltaMs: number): void {
    if (!this.skipButton) return
    const hidden = this.parts.quiet()
    this.glance.update(deltaMs, hidden)
    if (hidden !== this.hidden) {
      this.hidden = hidden
      this.box?.container.setVisible(!hidden)
      this.skipButton.setVisible(!hidden)
      if (hidden) this.hidePointer()
      else this.refresh()
    }
    const bottom = this.parts.hudBottomRowTop() - TOUR_FEEL.boxOverHud
    if (bottom !== this.boxBottom) this.placeBox(bottom)
    if (this.hand.visible) this.hand.stepAside(this.asideFromFarmer())
  }

  /** The doc changed or time passed: the hand follows its target (a new cell, the well once the can is empty). */
  refresh(now: EpochMs = this.parts.store.now()): void {
    if (!this.skipButton || this.hidden || this.shownStep === undefined) return
    const { store, fieldOrigin, isTilled } = this.parts
    const target = tourTarget(this.shownStep, store.doc, gardenOrigin(store.doc.layout, fieldOrigin), now, isTilled)
    if (!target || !this.aimAt(target)) {
      this.hidePointer()
      return
    }
    this.hand.pointAt(this.spot.x, this.spot.y)
    this.ring.setVisible(this.ringShown).setPosition(this.ringSpot.x, this.ringSpot.y)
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
    this.boxBottom = this.parts.hudBottomRowTop() - TOUR_FEEL.boxOverHud
    const box = openSpeechBox(scene, VILLAGE_NPCS.cedinho.name, VILLAGE_NPC_VOICE.cedinho, play, this.boxBottom, true)
    box.showSpeaker('cedinho')
    box.say([line], () => this.closeLine())
    this.box = box
    this.lastBox = box
    this.skipButton = new PaperButton(scene, TOUR_SKIP_LABEL, SKIP_DEPTH, () => this.parts.skip())
    this.placeBox(this.boxBottom)
    this.hidden = false
    this.update(0)
    this.refresh()
    if (step === TOUR_STEP.ship) this.glanceAtBox()
  }

  /** The box may stand far from the garden: the view goes there and back, so the player knows where it is. */
  private glanceAtBox(): void {
    if (this.aimAt({ kind: 'piece', piece: FARM_PIECE.shippingBox })) this.glance.start(this.spot)
  }

  private closeLine(): void {
    this.box?.container.destroy()
    this.box = undefined
  }

  private placeBox(bottom: number): void {
    this.boxBottom = bottom
    if (this.box) {
      this.box.setBottom(bottom - (this.skipButton?.height ?? 0) + TOUR_FEEL.skipOverlap)
      this.boxRight = this.box.bounds().right
    }
    const { x, y } = this.skipPosition()
    this.skipButton?.setCentre(x, y)
  }

  /** Hang below the text, above the HUD row; it keeps that place once the text is closed. */
  private skipPosition(): WorldPoint {
    const halfWidth = (this.skipButton?.width ?? 0) / 2
    return {
      x: Math.round(this.boxRight - TOUR_FEEL.skipInset - halfWidth),
      y: Math.round(this.boxBottom - (this.skipButton?.height ?? 0) / 2),
    }
  }

  /** Sets `spot`: a cell's middle on the ground, or over a piece's foot just under its picture's top. */
  private aimAt(target: TourTarget): boolean {
    this.spotIsCell = target.kind === 'cell'
    this.ringShown = target.kind === 'cell' || target.piece === FARM_PIECE.shippingBox
    if (target.kind === 'cell') {
      tileToWorld(target.u + CELL_CENTRE, target.v + CELL_CENTRE, this.spot)
      tileToWorld(target.u + CELL_CENTRE, target.v + CELL_CENTRE, this.ringSpot)
      return true
    }
    const piece = this.parts.piece(target.piece)
    if (!piece) return false
    this.spot.x = tileToWorld(piece.foot.x, piece.foot.y, this.ringSpot).x
    this.spot.y = piece.image.getTopCenter(this.scratch).y + TOUR_FEEL.pieceDrop
    return true
  }

  /** How far the hand steps aside so it never covers the farmer standing at the pointed cell (0 when clear). */
  private asideFromFarmer(): number {
    if (!this.spotIsCell) return 0
    const farmer = this.parts.farmerFoot()
    const dx = farmer.x - this.spot.x
    const near = Math.abs(dx) < TOUR_FEEL.farmerNear && Math.abs(farmer.y - this.spot.y) < TILE_HEIGHT
    if (!near) return 0
    return dx > 0 ? -TOUR_FEEL.handAside : TOUR_FEEL.handAside
  }

  private hidePointer(): void {
    this.hand.hide()
    this.ring.setVisible(false)
  }

  private close(): void {
    this.opening?.remove()
    this.opening = undefined
    this.glance.stop()
    this.closeLine()
    this.skipButton?.destroy()
    this.skipButton = undefined
    this.shownStep = undefined
    this.hidePointer()
  }

  private destroy(): void {
    this.close()
    this.hand.destroy()
    this.parts.scene.tweens.killTweensOf(this.ring)
    this.ring.destroy()
  }
}

/** The command "Pular" sends. */
export const SKIP_TOUR_COMMAND = { type: FARM_COMMAND.skipTour } as const
