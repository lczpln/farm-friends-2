import Phaser from 'phaser'
import {
  checkPlacement,
  decorationCandidate,
  placedMapPiece,
  type DecorationId,
  isMovablePiece,
  pieceOf,
  PLACED_PIECE_FIRST_ID,
  snappedPosition,
  vec2,
  worldToTile,
  type GameMap,
  type MapPiece,
  type PieceRef,
  type PlacementRefusal,
  type Vec2,
} from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { MOVE, MOVE_REASON } from '../constants/edit'
import { EFFECT } from '../constants/effects'
import { TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import type { FarmSession } from '../farm/FarmSession'
import type { WorkEffects } from '../farm/WorkEffects'
import type { CameraPan } from '../input/CameraPan'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import type { WorldWalker } from '../world/WorldWalker'
import { addPieceImage } from '../world/PieceLayer'
import { MoveView, stand } from './MoveView'

interface MoveParts {
  session: FarmSession
  map: GameMap
  images: readonly Phaser.GameObjects.Image[]
  shadows: GroundShadows
  audio: GameAudio
  toast: Toast
  effects: WorkEffects
  pan: CameraPan
  walker: WorldWalker
  lift: () => boolean
  cancel: () => void
  landed: (piece: MapPiece, image: Phaser.GameObjects.Image) => void
}

interface Drag {
  pointer: Phaser.Input.Pointer
  start: Vec2
  scroll: Vec2
  moved: boolean
}

interface Move {
  decoration?: DecorationId
  piece: MapPiece
  image: Phaser.GameObjects.Image
  ref: PieceRef
  position: Vec2
  view: MoveView
  refusal: PlacementRefusal | null
  phase: 'drag' | 'waiting' | 'landing'
}

const same = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y

/** One lift at a time. Only a green check issues a command; a drag never mutates the layout. */
export class MovePiece {
  private move: Move | undefined
  private drag: Drag | undefined
  private interrupted: Move | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly p: MoveParts,
  ) {
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.down, this)
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.up, this)
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.up, this)
  }

  get active() {
    return !!this.move
  }

  get preview() {
    const m = this.move
    return m && { position: m.position, refusal: m.refusal, ...m.view.buttons }
  }

  start(id: number) {
    const { map, images, shadows, walker, session, audio } = this.p
    const index = map.pieces.findIndex((piece) => piece.id === id)
    const piece = map.pieces[index]
    const image = images[index]
    if (this.active || !session.canWork || !piece || !image || !isMovablePiece(piece)) return
    if (!this.p.lift()) return
    walker.stopFollowing()
    const ref = piece.id >= PLACED_PIECE_FIRST_ID ? { placed: id } : { map: id }
    const view = new MoveView(this.scene, piece, image, shadows)
    const move: Move = { piece, image, ref, view, position: piece.position, refusal: null, phase: 'drag' }
    this.move = move
    this.check(move)
    audio.play(SOUND.pieceLift)
  }

  place(decoration: DecorationId, point: Vec2) {
    const { session, shadows, walker, audio, map } = this.p
    if (this.active || !session.canWork || !this.p.lift()) return
    walker.stopFollowing()
    const camera = this.scene.cameras.main
    const wanted = worldToTile(point.x + camera.scrollX, point.y + camera.scrollY, vec2())
    const { piece: placed } = decorationCandidate(this.farm(), decoration, wanted)
    const piece = placedMapPiece(map, placed)
    const image = addPieceImage(this.scene, piece)
    const view = new MoveView(this.scene, piece, image, shadows, true)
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
    audio.play(SOUND.pieceLift)
  }
  private farm() {
    const { ground, wilds, fieldOrigin, store } = this.p.session
    return { ground, wilds, ...(fieldOrigin ? { fieldOrigin } : {}), doc: store.doc, now: store.now() }
  }

  denied() {
    if (this.move?.phase === 'drag') this.finish(this.move)
  }

  private clearNotice(reason: PlacementRefusal | null) {
    if (reason && this.p.toast.shownText === MOVE_REASON[reason]) this.p.toast.hide()
  }

  private check(m: Move) {
    const old = m.refusal
    const farm = this.farm()
    m.refusal = m.decoration
      ? decorationCandidate(farm, m.decoration, m.position).refusal
      : checkPlacement(farm, m.ref, m.position)
    if (old !== m.refusal) this.clearNotice(old)
    m.view.preview(m.position, !m.refusal, MOVE.snapMs)
  }

  private down(pointer: Phaser.Input.Pointer) {
    if (this.p.pan.consumedGesture) {
      this.drag = undefined
      return
    }
    if (this.move?.phase !== 'drag') return
    const camera = this.scene.cameras.main
    this.drag = { pointer, start: this.move.position, scroll: vec2(camera.scrollX, camera.scrollY), moved: false }
  }

  private up(pointer: Phaser.Input.Pointer) {
    const m = this.move
    const d = this.drag
    if (!m || m.phase !== 'drag' || !d || d.pointer !== pointer) return
    this.drag = undefined
    if (this.p.pan.consumedGesture) return
    this.track(m, d, 0)
    if (d.moved) {
      if (m.refusal) this.refuse(m, m.refusal)
      return
    }
    const button = m.view.hit(pointer.x, pointer.y)
    if (!button || button !== m.view.hit(pointer.downX, pointer.downY)) return
    if (button === 'cancel') {
      this.finish(m)
      return
    }
    if (m.refusal) {
      this.refuse(m, m.refusal)
      return
    }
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
    this.p.toast.show(MOVE_REASON[reason])
  }

  private track(m: Move, d: Drag, ms: number) {
    const { pointer, start, scroll } = d
    const { x, y, downX, downY } = pointer
    if (!d.moved && Math.hypot(x - downX, y - downY) <= TAP_MAX_TRAVEL_ART_PX) return
    d.moved = true
    const camera = this.scene.cameras.main
    const edge = (px: number, extent: number) => (px < MOVE.edgePx ? -1 : px > extent - MOVE.edgePx ? 1 : 0)
    const dx = edge(x, camera.width),
      dy = edge(y, camera.height)
    if (ms && (dx || dy)) {
      const direction = worldToTile(dx, dy, vec2())
      const speed = (MOVE.tilesPerSecond * ms) / 1000 / Math.hypot(direction.x, direction.y)
      this.p.walker.panBy(-dx * speed, -dy * speed)
    }
    const delta = worldToTile(x - downX + camera.scrollX - scroll.x, y - downY + camera.scrollY - scroll.y, vec2())
    const position = snappedPosition(m.piece, vec2(start.x + delta.x, start.y + delta.y), this.p.session.wilds.map)
    if (same(position, m.position)) return
    m.position = position
    this.check(m)
    this.p.audio.play(SOUND.pieceDrag)
  }

  private resolved(m: Move) {
    const { wilds, store } = this.p.session
    return wilds.map && pieceOf(wilds.map, store.doc.layout, m.ref)
  }

  update(ms: number, lost: boolean) {
    const m = this.move
    if (!m) {
      // A disconnect can hide the answer to a check. Reconcile the drawing after the server sends the layout again.
      if (this.interrupted && !lost && !this.p.session.pendingCommands) {
        const { piece, image } = this.interrupted
        const resolved = this.resolved(this.interrupted)
        if (resolved && !same(piece.position, resolved.position)) {
          Object.assign(piece, resolved)
          stand(image, piece, this.p.shadows)
          this.p.landed(piece, image)
        }
        this.interrupted = undefined
      }
      return
    }
    m.view.update()
    if (m.phase === 'landing') return
    if (lost) {
      if (!m.decoration && m.phase === 'waiting') this.interrupted = m
      this.finish(m)
    } else if (m.phase === 'waiting') {
      if (this.p.session.pendingCommands) return
      const resolved = this.resolved(m)
      if (!resolved || !same(resolved.position, m.position)) this.finish(m)
      else this.finish(m, resolved)
    } else if (this.drag && !this.p.pan.consumedGesture) this.track(m, this.drag, ms)
  }

  private finish(m: Move, resolved?: MapPiece) {
    const returning = !resolved
    if (returning) this.p.cancel()
    this.drag = undefined
    m.phase = 'landing'
    this.clearNotice(m.refusal)
    m.view.settle(
      returning,
      () => {
        if (resolved) {
          Object.assign(m.piece, resolved)
        }
        const { x, y } = m.piece.position
        this.p.effects.playAtPoint(EFFECT.dust, x, y, m.view.width)
        this.p.audio.play(returning ? SOUND.returnPiece : SOUND.pieceLand)
      },
      () => {
        if (m.decoration) {
          this.p.shadows.replace(m.piece.id, null)
          m.image.destroy()
        } else if (resolved) this.p.landed(m.piece, m.image)
        this.move = undefined
      },
    )
  }
}
