import {
  BUILD_ID,
  checkPlacement,
  checkSpot,
  isBarnBuildId,
  placeStep,
  vec2,
  type PlacementCheck,
  type PlacementFarm,
  type PlacementRefusal,
  type PlannedBuildId,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { MOVE, MOVE_REASON, PLACE_WORK } from '../constants/edit'
import type { MapChoice, MapStage } from '../mapViewer/viewedPlace'
import { raiseLandingDust } from './landingDust'
import { MoveView } from './MoveView'
import { PieceDrag, type DraggedPiece } from './PieceDrag'
import { drawWork, middleOf, raiseScaffold, spotsOf, startingSpot, type SpotAt, type WorkSpot } from './workInHand'

export interface PlaceWorkParts {
  stage: MapStage
  what: PlannedBuildId
  /** The farm on show, as the rules read it now. */
  farm: () => PlacementFarm
  /** The check on a free place: asks the server. False when it could not be asked. */
  confirm: (position: Vec2) => boolean
  /** The X: nothing was paid. */
  cancel: () => void
}

/** The sounds of a work in hand. */
export const PLACE_WORK_SOUNDS = [
  SOUND.pieceLift,
  SOUND.pieceDrag,
  SOUND.pieceLand,
  SOUND.returnPiece,
  SOUND.denied,
  SOUND.fenceKnock,
] as const

/** Only where it would stand is wanted, asked every frame of a drag. */
const unjudged: PlacementCheck = () => null

/**
 * Tio Cedinho asks where a new work goes, and the owner shows it on the farm: it is in hand from the start, on free
 * ground; a drag takes it elsewhere, the check orders it and the X gives up.
 */
export class PlaceWork implements MapChoice {
  readonly pansWithOneFinger = false
  private readonly spotAt: SpotAt
  private readonly image: Phaser.GameObjects.Image | Phaser.GameObjects.Container
  private readonly view: MoveView
  private readonly drag: PieceDrag
  private spot: WorkSpot
  private phase: 'drag' | 'waiting' | 'landing' = 'drag'

  constructor(private readonly p: PlaceWorkParts) {
    const { stage, what, farm } = p
    const { scene, map, shadows, camera, pan, audio, toast } = stage
    this.spotAt = spotsOf(farm, map, what)
    this.spot = startingSpot(stage, this.spotAt)
    const { piece } = this.spot
    const { image, attachment } = drawWork(scene, farm(), what, piece)
    this.image = image
    this.view = new MoveView(scene, { ...piece }, image, shadows, {
      fresh: true,
      construction: true,
      ...(attachment && { attachment }),
    })
    this.drag = new PieceDrag({ scene, audio, pan, slide: (dx, dy) => camera.dragBy(dx, dy), held: () => this.held })
    const { x, y } = middleOf(what, piece)
    camera.cutTo(x, y)
    this.show()
    toast.show(this.spot.refusal ? PLACE_WORK.noRoom : PLACE_WORK.notice)
    audio.play(SOUND.pieceLift)
  }

  /** Scripted checks: where it is held and where its buttons are on the screen. */
  get preview() {
    if (this.phase === 'landing') return undefined
    return { position: this.spot.piece.position, refusal: this.spot.refusal, ...this.view.buttons.points }
  }

  update(deltaMs: number): void {
    this.view.update(deltaMs)
    this.drag.update(deltaMs)
  }

  /** The server would not have it there: it stays in hand. */
  refuse(reason: PlacementRefusal): void {
    const { audio, toast } = this.p.stage
    this.phase = 'drag'
    this.view.buttons.setShown(true)
    this.view.refuse()
    audio.play(SOUND.denied)
    toast.show(MOVE_REASON[reason])
  }

  /** It is ordered: it comes down in its place, which is a work site from then on; `then` runs once that was seen. */
  land(then: () => void): void {
    const { stage, what } = this.p
    const { scene, effects, audio, toast } = stage
    const { piece } = this.spot
    this.phase = 'landing'
    this.drag.end()
    toast.hide()
    this.view.settle(
      false,
      () => {
        raiseLandingDust(effects, piece)
        audio.play(SOUND.pieceLand)
      },
      () => {
        if (this.image.active) this.image.destroy()
        stage.shadows.replace(piece.id, null)
        raiseScaffold(scene, what, piece)
        audio.play(SOUND.fenceKnock)
        scene.time.delayedCall(PLACE_WORK.seenMs, then)
      },
    )
  }

  private get held(): DraggedPiece | undefined {
    if (this.phase !== 'drag') return undefined
    const { piece } = this.spot
    return {
      position: piece.position,
      step: placeStep(piece.piece),
      snap: (wanted) => this.spotAt(wanted, unjudged).piece.position,
      moved: (position) => this.bring(position, checkSpot),
      rested: () => this.bring(this.spot.piece.position, checkPlacement),
      dropped: () => this.dropped(),
      tapped: (pointer) => this.tapped(pointer),
    }
  }

  private bring(position: Vec2, judge: PlacementCheck): void {
    this.spot = this.spotAt(position, judge)
    this.show()
  }

  private show(): void {
    this.view.preview(this.spot.piece.position, !this.spot.refusal, MOVE.snapMs)
  }

  /** What is bigger than its buttons comes back whole into view. */
  private dropped(): void {
    const { stage, what } = this.p
    if (what === BUILD_ID.secondGarden || isBarnBuildId(what)) {
      const { x, y } = middleOf(what, this.spot.piece)
      stage.camera.lookAt(x, y)
    }
    if (this.spot.refusal) this.refuse(this.spot.refusal)
  }

  private tapped(pointer: Phaser.Input.Pointer): void {
    const button = this.view.buttons.pressed(pointer)
    const { piece, refusal } = this.spot
    if (button === 'cancel') {
      this.phase = 'landing'
      this.p.stage.audio.play(SOUND.returnPiece)
      this.p.cancel()
    } else if (button === 'ok') {
      if (refusal) this.refuse(refusal)
      else if (this.p.confirm(vec2(piece.position.x, piece.position.y))) {
        this.phase = 'waiting'
        // Gone until the answer: the press is seen at once, however slow the server.
        this.view.buttons.setShown(false)
      }
    }
  }
}
