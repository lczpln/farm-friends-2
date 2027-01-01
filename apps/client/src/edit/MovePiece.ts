import type Phaser from 'phaser'
import {
  MAP_ID,
  isMachineId,
  freeGateSpot,
  isRightOfGate,
  isTiedToGate,
  placementStart,
  machineJob,
  type Facing,
  type MachineId,
  checkPlacement,
  checkSpot,
  buildingSite,
  PLACEMENT_REFUSAL,
  tileToWorld,
  decorationCandidate,
  placedMapPiece,
  type PlaceableId,
  canMovePiece,
  isUnderWork,
  dogStoryStage,
  guardDogBy,
  pieceOf,
  PLACED_PIECE_FIRST_ID,
  snappedPosition,
  vec2,
  worldToTile,
  type GameMap,
  type MapPiece,
  type MoveRef,
  gardenSizeFor,
  SECOND_GARDEN_SIGN_ID,
  GARDEN_SIGN_ID,
  gardenOrigin,
  gardenPiece,
  type PlacementRefusal,
  placeStep,
  stationAsBuilt,
  type Vec2,
} from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { GATE_FULL_NOTICE, MOVE, MOVE_REASON } from '../constants/edit'
import type { FarmInterior } from '../farm/interior/FarmInterior'
import type { FarmSession } from '../farm/FarmSession'
import type { WorkEffects } from '../farm/WorkEffects'
import type { CameraPan } from '../input/CameraPan'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import type { WorldWalker } from '../world/WorldWalker'
import { addPieceImage } from '../world/PieceLayer'
import { gardenMiddle } from './gardenMiddle'
import { raiseLandingDust } from './landingDust'
import { MoveView, stand } from './MoveView'
import { PieceDrag, type DraggedPiece } from './PieceDrag'

interface MoveParts {
  interior: () => FarmInterior | undefined
  facing: () => Facing
  returnMachine: (id: MachineId, point: Vec2) => void
  session: FarmSession
  map: GameMap
  images: readonly Phaser.GameObjects.Image[]
  shadows: GroundShadows
  audio: GameAudio
  toast: Toast
  effects: WorkEffects
  pan: CameraPan
  walker: WorldWalker
  occupants: () => Iterable<Vec2>
  lift: (id?: number) => boolean
  uncover: (id: number, x: number, y: number) => boolean
  cancel: () => void
  liftGarden: (piece: MapPiece) => { group: Phaser.GameObjects.Container; bica: MapPiece | undefined; land: () => void }
  landed: (piece: MapPiece, image: Phaser.GameObjects.Image) => void
}

interface Move {
  site?: ReturnType<typeof buildingSite>
  decoration?: PlaceableId
  piece: MapPiece
  /** The piece with the ground it covers as built, where that differs (the weather station's instruments). */
  built?: MapPiece
  image: Phaser.GameObjects.Image | Phaser.GameObjects.Container
  landGarden?: () => void
  ref: MoveRef
  position: Vec2
  view: MoveView
  refusal: PlacementRefusal | null
  phase: 'drag' | 'waiting' | 'landing'
}

const same = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y

/** One lift at a time. Only a green check issues a command; a drag never mutates the layout. */
export class MovePiece {
  private move: Move | undefined
  private readonly drag: PieceDrag
  private interrupted: Move | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly p: MoveParts,
  ) {
    this.drag = new PieceDrag({
      scene,
      audio: p.audio,
      pan: p.pan,
      slide: (dx, dy) => p.walker.panBy(dx, dy),
      held: () => this.dragged,
    })
  }

  /** The farmer and who visits (tiles). */
  private readonly people = (): Vec2[] => [this.p.walker.position, ...this.p.occupants()]

  get active() {
    return !!this.move
  }

  /** What goes on the gate is in hand: nothing may hang over the gate meanwhile. */
  get tiesToGate() {
    return !!this.move && isTiedToGate(this.move.piece.piece)
  }

  get preview() {
    const m = this.move
    return m && { position: m.position, refusal: m.refusal, ...m.view.buttons.points }
  }

  /** The ground point under this image while it is lifted, for what rides along with it (the guard dog). */
  groundUnder(image: Phaser.GameObjects.Image): Vec2 | undefined {
    return this.move?.image === image ? this.move.view.ground : undefined
  }

  private garden(second = false) {
    const { fieldOrigin, store } = this.p.session
    const extra = store.doc.layout.secondGarden
    if (second) return extra && gardenPiece(extra, gardenSizeFor(store.doc, 'second'), 'second')
    return fieldOrigin && gardenPiece(gardenOrigin(store.doc.layout, fieldOrigin), gardenSizeFor(store.doc))
  }

  private frameGarden(piece: MapPiece, position: Vec2) {
    const { x, y } = gardenMiddle(piece, position)
    this.p.walker.lookAt(x, y)
  }

  start(id: number) {
    const { map, images, shadows, walker, session, audio } = this.p
    const second = id === SECOND_GARDEN_SIGN_ID
    if (second || id === GARDEN_SIGN_ID) {
      if (
        session.store.doc.builds.some(
          (job) =>
            typeof job.what === 'object' && job.what.repair === 'bica' && (job.what.garden === 'second') === second,
        )
      ) {
        this.p.toast.show(MOVE_REASON[PLACEMENT_REFUSAL.busy])
        return
      }
      const piece = this.garden(second)
      if (!piece || this.active || !session.canWork || !this.p.lift()) return
      walker.stopFollowing()
      const { group, land, bica } = this.p.liftGarden(piece)
      const view = new MoveView(this.scene, piece, group, shadows, { attachment: bica, people: this.people })
      this.frameGarden(piece, piece.position)
      this.move = {
        piece,
        image: group,
        ref: { garden: second ? 'second' : true },
        landGarden: land,
        view,
        position: piece.position,
        refusal: null,
        phase: 'drag',
      }
      this.check(this.move)
      audio.play(SOUND.pieceLift)
      return
    }
    if (machineJob(session.store.doc.layout.placed.find((p) => p.id === id))) return
    const interior = this.p.interior()
    if (interior) {
      const entry = interior.machine(id)
      if (!entry || this.active || !session.canWork || !this.p.lift()) return
      walker.stopFollowing()
      const { piece } = entry
      entry.image.setVisible(false)
      const image = addPieceImage(this.scene, piece)
      const view = new MoveView(this.scene, piece, image, shadows, { isIndoors: true, people: this.people })
      this.move = { piece, image, ref: { placed: id }, view, position: piece.position, refusal: null, phase: 'drag' }
      this.check(this.move)
      audio.play(SOUND.pieceLift)
      return
    }
    const index = map.pieces.findIndex((piece) => piece.id === id)
    const piece = map.pieces[index]
    const image = images[index]
    if (piece && isUnderWork(session.store.doc, piece)) {
      this.p.toast.show('Obra em andamento')
      return
    }
    if (this.active || !session.canWork || !piece || !image || !canMovePiece(session.store.doc, piece)) return
    if (!this.p.lift(piece.id)) return
    walker.stopFollowing()
    const ref = piece.id >= PLACED_PIECE_FIRST_ID ? { placed: id } : { map: id }
    const attachment = guardDogBy(session.store.doc, piece)
    const built = stationAsBuilt(session.wilds.map ?? map, piece, session.store.doc)
    const view = new MoveView(this.scene, piece, image, shadows, {
      attachment,
      built,
      people: this.people,
      uncover: !!attachment && dogStoryStage(session.store.doc) === 'lift',
    })
    const move: Move = { piece, built, image, ref, view, position: piece.position, refusal: null, phase: 'drag' }
    this.move = move
    this.check(move)
    audio.play(SOUND.pieceLift)
  }

  place(decoration: PlaceableId, point: Vec2) {
    const { session, shadows, walker, audio, map } = this.p
    if (this.active || !session.canWork) return
    const tied = isTiedToGate(decoration)
    const gate = tied ? freeGateSpot(this.farm(), decoration, walker.position) : undefined
    if (tied && !gate) {
      audio.play(SOUND.denied)
      this.p.toast.show(GATE_FULL_NOTICE)
      return
    }
    if (!this.p.lift()) return
    walker.stopFollowing()
    if (gate) {
      const { x, y } = tileToWorld(gate.x, gate.y, vec2())
      walker.lookAt(x, y)
    }
    const camera = this.scene.cameras.main
    // Indoors a new piece starts beside the farmer, not under the finger.
    const wanted =
      gate ??
      (isMachineId(decoration) || this.p.interior()
        ? placementStart(this.farm(), decoration, walker.position, this.p.facing())
        : worldToTile(point.x / camera.zoom + camera.worldView.x, point.y / camera.zoom + camera.worldView.y, vec2()))
    const { piece: placed } = decorationCandidate(this.farm(), decoration, wanted)
    const piece = placedMapPiece(map, placed)
    const image = addPieceImage(this.scene, piece)
    const view = new MoveView(this.scene, piece, image, shadows, {
      fresh: true,
      isIndoors: !!this.p.interior(),
      people: this.people,
    })
    this.move = {
      decoration,
      piece,
      image,
      ref: { placed: piece.id },
      view,
      position: piece.position,
      refusal: null,
      phase: 'drag',
    }
    this.check(this.move)
    audio.play(isMachineId(decoration) ? SOUND.toolTaken : SOUND.pieceLift)
  }

  private farm() {
    const { ground, wilds, fieldOrigin, store } = this.p.session
    return {
      interior: this.p.interior()?.roomMap,
      occupants: this.people(),
      ground,
      wilds,
      ...(fieldOrigin ? { fieldOrigin } : {}),
      doc: store.doc,
      now: store.now(),
    }
  }

  denied() {
    if (this.move?.phase === 'drag') this.finish(this.move)
  }

  private notice(reason: PlacementRefusal) {
    return this.p.interior() && reason === PLACEMENT_REFUSAL.gate ? 'Deixe a porta livre' : MOVE_REASON[reason]
  }

  private clearNotice(reason: PlacementRefusal | null) {
    if (reason && this.p.toast.shownText === this.notice(reason)) this.p.toast.hide()
  }

  private check(m: Move, judge = checkPlacement) {
    const old = m.refusal
    const farm = this.farm()
    m.refusal = m.decoration
      ? decorationCandidate(farm, m.decoration, m.position, judge).refusal
      : judge(farm, m.ref, m.position)
    m.site = m.refusal ? undefined : buildingSite(this.p.map, m.piece, m.position)
    if (m.site && (m.site([this.p.walker.position]) || m.site(this.p.occupants())))
      m.refusal = PLACEMENT_REFUSAL.occupied
    if (old !== m.refusal) this.clearNotice(old)
    this.turn(m, m.position)
    m.view.preview(m.position, !m.refusal, MOVE.snapMs)
  }

  /** What is tied to the gate is drawn for the side it is over. */
  private turn({ piece, view }: Move, at: Vec2) {
    if (piece.onRight === undefined) return
    piece.onRight = isRightOfGate(this.p.map, at)
    view.redraw()
  }

  /** What the finger drags, while it is in hand. */
  private get dragged(): DraggedPiece | undefined {
    const m = this.move
    if (m?.phase !== 'drag') return undefined
    return {
      position: m.position,
      step: placeStep(m.piece.piece),
      snap: (wanted) => snappedPosition(m.built ?? m.piece, wanted, this.p.session.wilds.map),
      moved: (position) => {
        m.position = position
        this.check(m, checkSpot)
      },
      rested: () => this.check(m),
      dropped: () => {
        if ('garden' in m.ref) this.frameGarden(m.piece, m.position)
        if (m.refusal) this.refuse(m, m.refusal)
      },
      tapped: (pointer) => this.tapped(m, pointer),
    }
  }

  private tapped(m: Move, pointer: Phaser.Input.Pointer) {
    const button = m.view.buttons.pressed(pointer)
    const isBeside = !m.view.buttons.hit(pointer.x, pointer.y)
    if (isBeside && !m.decoration && this.p.uncover(m.piece.id, pointer.x, pointer.y)) return this.finish(m)
    if (!button) return
    if (button === 'cancel') return this.finish(m)
    if (m.refusal) return this.refuse(m, m.refusal)
    m.phase = 'waiting'
    const result = this.p.session.run(
      m.decoration
        ? { type: 'colocar', decoration: m.decoration, position: m.position }
        : { type: 'mover', piece: m.ref, position: m.position },
    )
    if (result.refusal) this.finish(m)
  }

  private refuse(m: Move, reason: PlacementRefusal) {
    m.view.refuse()
    this.p.audio.play(SOUND.denied)
    this.p.toast.show(this.notice(reason))
  }

  private resolved(m: Move) {
    const { wilds, store } = this.p.session
    if ('garden' in m.ref) return this.garden(m.ref.garden === 'second')
    return wilds.map && pieceOf(wilds.map, store.doc.layout, m.ref, this.p.interior()?.area ?? MAP_ID.farm)
  }

  update(ms: number, lost: boolean) {
    const m = this.move
    if (!m) {
      // A disconnect can hide the answer to a check. Reconcile the drawing after the server sends the layout again.
      if (this.interrupted && !lost && !this.p.session.pendingCommands) {
        const { piece, image } = this.interrupted
        const resolved = this.resolved(this.interrupted)
        if ('texture' in image && resolved && !same(piece.position, resolved.position)) {
          Object.assign(piece, resolved)
          stand(image, piece, this.p.shadows)
          this.p.landed(piece, image)
        }
        this.interrupted = undefined
      }
      return
    }
    m.view.update(ms)
    if (m.phase === 'landing') return
    if (lost) {
      if (!this.p.interior() && !m.landGarden && !m.decoration && m.phase === 'waiting') this.interrupted = m
      this.finish(m)
    } else if (m.phase === 'waiting') {
      if (this.p.session.pendingCommands) return
      const resolved = this.resolved(m)
      if (!resolved || resolved.piece !== m.piece.piece || !same(resolved.position, m.position)) this.finish(m)
      else this.finish(m, resolved)
    } else {
      this.drag.update(ms)
      if (m.site) {
        const taken = m.site([this.p.walker.position]) || m.site(this.p.occupants())
        if (taken !== !!m.refusal) {
          this.clearNotice(m.refusal)
          m.refusal = taken ? PLACEMENT_REFUSAL.occupied : null
          m.view.preview(m.position, !taken, MOVE.snapMs)
        }
      }
    }
  }

  private finish(m: Move, resolved?: MapPiece) {
    const returning = !resolved
    if (returning) this.turn(m, m.piece.position)
    if (returning) this.p.cancel()
    if (returning && m.landGarden) this.frameGarden(m.piece, m.piece.position)
    this.drag.end()
    m.phase = 'landing'
    this.clearNotice(m.refusal)
    const toBag = returning && isMachineId(m.decoration) ? m.decoration : undefined
    if (toBag) {
      this.p.returnMachine(toBag, vec2(m.image.x, m.image.y))
      m.image.setVisible(false)
    }
    m.view.settle(
      returning && !toBag,
      () => {
        if (resolved) {
          Object.assign(m.piece, resolved)
        }
        if (toBag) return
        if (!this.p.interior()) raiseLandingDust(this.p.effects, m.piece)
        this.p.audio.play(returning ? SOUND.returnPiece : SOUND.pieceLand)
      },
      () => {
        const interior = this.p.interior()
        if (interior) {
          interior.syncPlaced()
        } else if (m.landGarden) m.landGarden()
        else if (m.decoration) {
          this.p.shadows.replace(m.piece.id, null)
          if (m.image.active) m.image.destroy()
        } else if (resolved && 'texture' in m.image) this.p.landed(m.piece, m.image)
        this.move = undefined
      },
    )
  }
}
