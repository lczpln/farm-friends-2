import { vec2, worldToTile, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { MOVE } from '../constants/edit'
import { TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import type { CameraPan } from '../input/CameraPan'
import { dragSteps } from './dragSteps'

/** What a finger drags over the ground now. */
export interface DraggedPiece {
  /** Where it is held now (tiles). */
  position: Vec2
  /** How far it goes at a time (tiles). */
  step: number
  /** The nearest place it may be shown at. */
  snap: (wanted: Vec2) => Vec2
  /** It is over another place. */
  moved: (position: Vec2) => void
  /** The finger stopped over this place, or is about to leave it there: time for what takes longer to work out. */
  rested: () => void
  /** The finger left it where it is. */
  dropped: () => void
  /** A tap, no drag: on its buttons or beside them. */
  tapped: (pointer: Phaser.Input.Pointer) => void
}

export interface PieceDragParts {
  scene: Phaser.Scene
  audio: Pick<GameAudio, 'play'>
  pan: Pick<CameraPan, 'consumedGesture'>
  /** Slides the world by this many art px: the piece reached an edge of the screen. */
  slide: (dx: number, dy: number) => void
  /** What is in hand and may be dragged now; none while nothing is, or while it waits or lands. */
  held: () => DraggedPiece | undefined
}

interface Drag {
  pointer: Phaser.Input.Pointer
  start: Vec2
  scroll: Vec2
  moved: boolean
  /** How many steps of it the piece has followed so far, along u and v. */
  steps: Vec2
  /** How long the finger has been over this place, until it counts as resting there (ms). */
  restingMs?: number
}

const same = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y

/** One finger anywhere on the screen drags what is in hand, a step at a time; two move the view instead (`CameraPan`). */
export class PieceDrag {
  private drag: Drag | undefined
  private sinceTickMs = Infinity

  constructor(private readonly p: PieceDragParts) {
    const { input } = p.scene
    input.on(Phaser.Input.Events.POINTER_DOWN, this.down, this)
    input.on(Phaser.Input.Events.POINTER_UP, this.up, this)
    input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.up, this)
  }

  /** Once a frame: the view slides while the finger rests at an edge of the screen. */
  update(deltaMs: number): void {
    this.sinceTickMs += deltaMs
    const held = this.p.held()
    const { drag } = this
    if (!held || !drag || this.p.pan.consumedGesture) return
    this.track(held, drag, deltaMs)
    if (drag.restingMs === undefined) return
    drag.restingMs += deltaMs
    if (drag.restingMs >= MOVE.restMs) this.rest(held, drag)
  }

  /** What was in hand is not any more. */
  end(): void {
    this.drag = undefined
  }

  private down(pointer: Phaser.Input.Pointer): void {
    if (this.p.pan.consumedGesture) return this.end()
    const held = this.p.held()
    if (!held) return
    const { scrollX, scrollY } = this.p.scene.cameras.main
    this.drag = { pointer, start: held.position, scroll: vec2(scrollX, scrollY), moved: false, steps: vec2() }
  }

  private up(pointer: Phaser.Input.Pointer): void {
    const { drag } = this
    const held = this.p.held()
    if (!held || drag?.pointer !== pointer) return
    this.end()
    if (this.p.pan.consumedGesture) return
    this.track(held, drag, 0)
    this.rest(held, drag)
    if (drag.moved) held.dropped()
    else held.tapped(pointer)
  }

  /** Tells once that the finger rests over a place it was brought to. */
  private rest(held: DraggedPiece, drag: Drag): void {
    if (drag.restingMs === undefined) return
    drag.restingMs = undefined
    held.rested()
  }

  private track(held: DraggedPiece, drag: Drag, deltaMs: number): void {
    const { pointer, start, scroll } = drag
    const { x, y, downX, downY } = pointer
    if (!drag.moved && Math.hypot(x - downX, y - downY) <= TAP_MAX_TRAVEL_ART_PX) return
    drag.moved = true
    const camera = this.p.scene.cameras.main
    this.slideAtEdge(pointer, camera, deltaMs)
    const delta = worldToTile(
      (x - downX) / camera.zoom + camera.scrollX - scroll.x,
      (y - downY) / camera.zoom + camera.scrollY - scroll.y,
      vec2(),
    )
    // The saved pivot can fall exactly between two valid anchors. Quantise travel first so
    // a subpixel of screen rounding cannot move the item a row on a horizontal drag.
    const { step } = held
    drag.steps = vec2(dragSteps(delta.x, step, drag.steps.x), dragSteps(delta.y, step, drag.steps.y))
    const position = held.snap(vec2(start.x + drag.steps.x * step, start.y + drag.steps.y * step))
    if (same(position, held.position)) return
    held.moved(position)
    drag.restingMs = 0
    if (this.sinceTickMs < MOVE.tickMs) return
    this.sinceTickMs = 0
    this.p.audio.play(SOUND.pieceDrag)
  }

  private slideAtEdge({ x, y }: Phaser.Input.Pointer, camera: Phaser.Cameras.Scene2D.Camera, deltaMs: number): void {
    const edge = (px: number, extent: number) => (px < MOVE.edgePx ? -1 : px > extent - MOVE.edgePx ? 1 : 0)
    const dx = edge(x, camera.width)
    const dy = edge(y, camera.height)
    if (!deltaMs || (!dx && !dy)) return
    const direction = worldToTile(dx, dy, vec2())
    const speed = (MOVE.tilesPerSecond * deltaMs) / 1000 / Math.hypot(direction.x, direction.y)
    this.p.slide(-dx * speed, -dy * speed)
  }
}
