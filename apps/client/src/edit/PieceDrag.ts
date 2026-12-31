import { vec2, worldToTile, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { MOVE } from '../constants/edit'
import { TAP_MAX_TRAVEL_ART_PX } from '../constants/input'
import type { CameraPan } from '../input/CameraPan'

/** What a finger drags over the ground now. */
export interface DraggedPiece {
  /** Where it is held now (tiles). */
  position: Vec2
  /** The nearest place it may be shown at. */
  snap: (wanted: Vec2) => Vec2
  /** It is over another place. */
  moved: (position: Vec2) => void
  /** The finger left it where it is. */
  dropped: () => void
  /** A tap, no drag: on its buttons or beside them. */
  tapped: (pointer: Phaser.Input.Pointer) => void
}

export interface PieceDragParts {
  scene: Phaser.Scene
  pan: Pick<CameraPan, 'consumedGesture'>
  /** Slides the world by this many art px: the piece reached an edge of the screen. */
  slide: (dx: number, dy: number) => void
  /** The size the ground is drawn at (a room shrinks to fit a phone). */
  scale?: () => number
  /** What is in hand and may be dragged now; none while nothing is, or while it waits or lands. */
  held: () => DraggedPiece | undefined
}

interface Drag {
  pointer: Phaser.Input.Pointer
  start: Vec2
  scroll: Vec2
  moved: boolean
}

const same = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y

/** One finger anywhere on the screen drags what is in hand by whole tiles; two move the view instead (`CameraPan`). */
export class PieceDrag {
  private drag: Drag | undefined

  constructor(private readonly p: PieceDragParts) {
    const { input } = p.scene
    input.on(Phaser.Input.Events.POINTER_DOWN, this.down, this)
    input.on(Phaser.Input.Events.POINTER_UP, this.up, this)
    input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.up, this)
  }

  /** Once a frame: the view slides while the finger rests at an edge of the screen. */
  update(deltaMs: number): void {
    const held = this.p.held()
    if (held && this.drag && !this.p.pan.consumedGesture) this.track(held, this.drag, deltaMs)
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
    this.drag = { pointer, start: held.position, scroll: vec2(scrollX, scrollY), moved: false }
  }

  private up(pointer: Phaser.Input.Pointer): void {
    const { drag } = this
    const held = this.p.held()
    if (!held || drag?.pointer !== pointer) return
    this.end()
    if (this.p.pan.consumedGesture) return
    this.track(held, drag, 0)
    if (drag.moved) held.dropped()
    else held.tapped(pointer)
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
    const scale = this.p.scale?.() ?? 1
    const position = held.snap(vec2(start.x + Math.round(delta.x / scale), start.y + Math.round(delta.y / scale)))
    if (!same(position, held.position)) held.moved(position)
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
