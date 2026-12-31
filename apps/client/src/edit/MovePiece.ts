import Phaser from 'phaser'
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
  isBarnBuildId,
  checkPlacement,
  buildingSite,
  PLACEMENT_REFUSAL,
  buildCandidate,
  type PlannedBuildId,
  REPAIR_ID,
  stationCandidate,
  tileToWorld,
  checkPlannedBuild,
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
  BUILD_ID,
  gardenSizeFor,
  SECOND_GARDEN_SIGN_ID,
  gardenBica,
  gardenFencePieces,
  originForMove,
  GARDEN_SIGN_ID,
  gardenOrigin,
  gardenPiece,
  GARDEN_START,
  type PlacementFarm,
  type PlacementRefusal,
  repairOfFrame,
  stationAsBuilt,
  type Vec2,
} from '@ff2/shared'
import type { GameAudio } from '../audio/GameAudio'
import { buildingCentre, scaffoldFoot } from '../constants/carpentry'
import { SOUND } from '../constants/audio'
import { GATE_FULL_NOTICE, MOVE, MOVE_REASON } from '../constants/edit'
import { EFFECT } from '../constants/effects'
import { TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import type { FarmInterior } from '../farm/interior/FarmInterior'
import type { FarmSession } from '../farm/FarmSession'
import type { WorkEffects } from '../farm/WorkEffects'
import type { CameraPan } from '../input/CameraPan'
import type { Toast } from '../ui/kit/Toast'
import type { GroundShadows } from '../world/GroundShadows'
import type { WorldWalker } from '../world/WorldWalker'
import { addPieceImage } from '../world/PieceLayer'
import { MoveView, stand } from './MoveView'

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
  /** A work left the hand: what waited for it (`holdsWork`) may show. */
  workLanded: () => void
}

interface Drag {
  pointer: Phaser.Input.Pointer
  start: Vec2
  scroll: Vec2
  moved: boolean
}

interface Move {
  site?: ReturnType<typeof buildingSite>
  build?: PlannedBuildId
  fixed?: boolean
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

/** How far round the farmer a new work looks for free ground to start on (tiles). */
const START_SEARCH_TILES = 8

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

  get building() {
    return !!this.move?.build && this.move.phase !== 'landing'
  }

  /** A work is in hand until it touches the ground: its scaffold and bar wait for that. */
  get holdsWork() {
    return !!this.move?.build
  }

  get active() {
    return !!this.move
  }

  /** What goes on the gate is in hand: nothing may hang over the gate meanwhile. */
  get tiesToGate() {
    return !!this.move && isTiedToGate(this.move.piece.piece)
  }

  get preview() {
    const m = this.move
    return m && { position: m.position, refusal: m.refusal, ...m.view.buttons }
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

  /** Frame the whole fence, including the sign half a tile outside the gate, after a drag. */
  private frameGarden(piece: MapPiece, position: Vec2) {
    const far = piece.footprint[2]!
    const middle = tileToWorld(
      position.x + (far.x - piece.position.x) / 2,
      position.y + (far.y - piece.position.y + 0.5) / 2,
      vec2(),
    )
    this.p.walker.lookAt(middle.x, middle.y)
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
      const view = new MoveView(this.scene, piece, group, shadows, { attachment: bica })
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
      const view = new MoveView(this.scene, piece, image, shadows, { roomScale: interior.roomScale })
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
    // Indoors the room is scaled and centred, so a new piece starts beside the farmer, not under the finger.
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
      roomScale: this.p.interior()?.roomScale,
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
  build(what: PlannedBuildId) {
    const { session, walker, map, shadows, audio, toast } = this.p
    if (this.active || !session.canWork) return
    const rejection = checkPlannedBuild(session.store.doc, what)
    if (rejection) {
      toast.show('Confira a obra com o Tio')
      session.run({ type: 'construir', what, position: null })
      return
    }
    walker.stopFollowing()
    if (what === BUILD_ID.secondGarden) return this.buildGarden()
    if (what === REPAIR_ID.estacao) return this.buildStation()
    const { piece: placed, upgrade, refusal } = buildCandidate(this.farm(), what, walker.position)
    const piece = placedMapPiece(map, placed)
    if (upgrade) {
      const at = buildingCentre(what, piece.position)
      walker.lookAt(at.x, at.y)
      if (refusal)
        toast.show(isBarnBuildId(what) ? 'Mova o celeiro antes de aumentar' : 'Mova o galinheiro antes de aumentar')
    }
    const image = addPieceImage(this.scene, piece)
    const view = new MoveView(this.scene, piece, image, shadows, { fresh: true, construction: true })
    this.move = {
      build: what,
      fixed: upgrade,
      piece,
      image,
      ref: { placed: piece.id },
      view,
      position: piece.position,
      refusal,
      phase: 'drag',
    }
    this.check(this.move)
    audio.play(SOUND.pieceLift)
  }

  /** The first weather station (#307): it is a piece of the map, so its own hidden image takes the chosen place. */
  private buildStation() {
    const { walker, shadows, audio } = this.p
    const farm = this.farm()
    // Beside the farmer on the screen, never over or before him.
    const beside = vec2(walker.position.x + 1, walker.position.y - 1)
    const site = this.nearestFree((at) => stationCandidate(farm, at), beside)
    if (!site) return
    const { piece, ref, refusal } = site
    const image = addPieceImage(this.scene, piece)
    const view = new MoveView(this.scene, piece, image, shadows, { fresh: true, construction: true })
    this.move = { build: REPAIR_ID.estacao, piece, image, ref, view, position: piece.position, refusal, phase: 'drag' }
    this.check(this.move)
    audio.play(SOUND.pieceLift)
  }

  /** Stands the map's own hidden station where its scaffold goes up, or back where the layout has it. */
  private seatStation(position: Vec2) {
    const { map, images, shadows } = this.p
    const index = map.pieces.findIndex((piece) => repairOfFrame(piece.piece) === REPAIR_ID.estacao)
    const piece = map.pieces[index]
    const image = images[index]
    if (!piece || !image) return
    const dx = position.x - piece.position.x
    const dy = position.y - piece.position.y
    piece.footprint = piece.footprint.map((point) => vec2(point.x + dx, point.y + dy))
    piece.position = vec2(position.x, position.y)
    stand(image, piece, shadows)
    if (!image.visible) shadows.replace(piece.id, null)
    this.p.landed(piece, image)
  }

  /** The candidate at `from`, or the first free one in rings around it; the one at `from` when none is free. */
  private nearestFree<T extends { refusal: PlacementRefusal | null }>(
    candidateAt: (at: Vec2) => T | undefined,
    from: Vec2,
  ): T | undefined {
    const first = candidateAt(from)
    if (!first?.refusal) return first
    for (let r = 1; r <= START_SEARCH_TILES; r++) {
      for (let x = -r; x <= r; x++)
        for (let y = -r; y <= r; y++) {
          if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue
          const next = candidateAt(vec2(from.x + x, from.y + y))
          if (next && !next.refusal) return next
        }
    }
    return first
  }

  /** Start on nearby clear ground if possible. Dragging still checks every cell with the server's placement rule. */
  private buildGarden() {
    const { walker, shadows, audio, session } = this.p
    const farm = this.farm()
    const build = BUILD_ID.secondGarden
    const candidate = this.nearestFree((at) => buildCandidate(farm, build, at), walker.position)!
    const origin = originForMove(candidate.piece.position)
    const piece = gardenPiece(origin, GARDEN_START, 'second')
    const foot = tileToWorld(piece.position.x, piece.position.y, vec2())
    const image = this.scene.add.container(foot.x, foot.y)
    const attachment =
      session.wilds.map &&
      session.fieldOrigin &&
      gardenBica(session.wilds.map, session.fieldOrigin, origin, 0, 'second')
    const boards = gardenFencePieces(origin, GARDEN_START).map((run) => ({
      id: piece.id,
      piece: run.frame,
      position: vec2(run.u, run.v),
      footprint: run.footprint,
    }))
    const sprites = boards.map((p) => addPieceImage(this.scene, p))
    if (attachment) sprites.push(addPieceImage(this.scene, attachment))
    sprites.sort((a, b) => a.depth - b.depth)
    for (const sprite of sprites) image.add(sprite.setPosition(sprite.x - foot.x, sprite.y - foot.y))
    const view = new MoveView(this.scene, piece, image, shadows, { fresh: true, construction: true, attachment })
    this.frameGarden(piece, piece.position)
    this.move = {
      build,
      piece,
      image,
      view,
      ref: { garden: 'second' },
      position: piece.position,
      refusal: null,
      phase: 'drag',
    }
    this.check(this.move)
    audio.play(SOUND.pieceLift)
  }

  private farm() {
    const { ground, wilds, fieldOrigin, store } = this.p.session
    return {
      interior: this.p.interior()?.roomMap,
      occupants: [this.p.walker.position, ...this.p.occupants()],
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

  private check(m: Move) {
    const old = m.refusal
    const farm = this.farm()
    m.refusal = m.build
      ? this.checkBuild(farm, m.build, m.position)
      : m.decoration
        ? decorationCandidate(farm, m.decoration, m.position).refusal
        : checkPlacement(farm, m.ref, m.position)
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

  private checkBuild(farm: PlacementFarm, what: PlannedBuildId, at: Vec2): PlacementRefusal | null {
    if (what !== REPAIR_ID.estacao) return buildCandidate(farm, what, at).refusal
    const site = stationCandidate(farm, at)
    return site ? site.refusal : PLACEMENT_REFUSAL.occupied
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
      if ('garden' in m.ref) this.frameGarden(m.piece, m.position)
      if (isBarnBuildId(m.build)) {
        const at = buildingCentre(m.build, m.position)
        this.p.walker.lookAt(at.x, at.y)
      }
      if (m.refusal) this.refuse(m, m.refusal)
      return
    }
    const button = m.view.hit(pointer.x, pointer.y)
    if (!button && !m.build && !m.decoration && this.p.uncover(m.piece.id, pointer.x, pointer.y)) {
      this.finish(m)
      return
    }
    if (!button || button !== m.view.hit(pointer.downX, pointer.downY)) return
    if (button === 'cancel') {
      if (m.build) this.p.session.run({ type: 'construir', what: m.build, position: null })
      this.finish(m)
      return
    }
    if (m.refusal) {
      this.refuse(m, m.refusal)
      return
    }
    m.phase = 'waiting'
    if (m.build === REPAIR_ID.estacao) this.seatStation(m.position)
    const result = this.p.session.run(
      m.build
        ? { type: 'construir', what: m.build, position: m.position }
        : m.decoration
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

  private track(m: Move, d: Drag, ms: number) {
    if (m.fixed) return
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
    const delta = worldToTile(
      (x - downX) / camera.zoom + camera.scrollX - scroll.x,
      (y - downY) / camera.zoom + camera.scrollY - scroll.y,
      vec2(),
    )
    // The saved pivot can fall exactly between two valid anchors. Quantise travel first so
    // a subpixel of screen rounding cannot move the item a row on a horizontal drag.
    const scale = this.p.interior()?.roomScale ?? 1
    const target = vec2(start.x + Math.round(delta.x / scale), start.y + Math.round(delta.y / scale))
    const position = snappedPosition(m.built ?? m.piece, target, this.p.session.wilds.map)
    if (same(position, m.position)) return
    m.position = position
    this.check(m)
    this.p.audio.play(SOUND.pieceDrag)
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
    m.view.update()
    if (m.phase === 'landing') return
    if (lost) {
      if (!this.p.interior() && !m.landGarden && !m.decoration && !m.build && m.phase === 'waiting')
        this.interrupted = m
      this.finish(m)
    } else if (m.phase === 'waiting') {
      if (this.p.session.pendingCommands) return
      const resolved = this.resolved(m)
      if (m.build && this.p.session.store.doc.buildPlan === m.build) {
        m.phase = 'drag'
        this.check(m)
        this.refuse(m, m.refusal ?? PLACEMENT_REFUSAL.occupied)
        return
      }
      if (!resolved || resolved.piece !== m.piece.piece || !same(resolved.position, m.position)) this.finish(m)
      else this.finish(m, resolved)
    } else {
      if (this.drag && !this.p.pan.consumedGesture) this.track(m, this.drag, ms)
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
    if (returning && m.build === REPAIR_ID.estacao) {
      const kept = this.resolved(m)
      if (kept) this.seatStation(kept.position)
    }
    if (returning && !m.build) this.p.cancel()
    if (returning && m.landGarden) this.frameGarden(m.piece, m.piece.position)
    this.drag = undefined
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
        const { x, y } = m.piece.position
        if (toBag) return
        if (!this.p.interior()) this.p.effects.playAtPoint(EFFECT.dust, x, y, m.view.width)
        this.p.audio.play(returning ? SOUND.returnPiece : SOUND.pieceLand)
      },
      () => {
        const interior = this.p.interior()
        if (interior) {
          interior.syncPlaced()
        } else if (m.landGarden) m.landGarden()
        else if (m.decoration || m.build) {
          // The station's own image is already there, under its scaffold.
          if (m.build !== REPAIR_ID.estacao) this.p.shadows.replace(m.piece.id, null)
          if (m.image.active) m.image.destroy()
          if (resolved && isBarnBuildId(m.build)) {
            const at = scaffoldFoot(resolved.position, m.build)
            this.p.walker.lookAt(at.x, at.y)
          }
          if (returning && m.fixed) {
            const index = this.p.map.pieces.findIndex((p) => p.id === m.piece.id)
            if (index >= 0) stand(this.p.images[index]!, this.p.map.pieces[index]!, this.p.shadows)
          }
        } else if (resolved && 'texture' in m.image) this.p.landed(m.piece, m.image)
        this.move = undefined
        if (m.build) this.p.workLanded()
      },
    )
  }
}
