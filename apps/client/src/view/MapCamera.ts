import type { CollisionGrid } from '@ff2/shared'
import type Phaser from 'phaser'
import { CAMERA_RECENTRE_MS } from '../constants/camera'
import { PixelCamera } from './PixelCamera'
import { clampZoom, farZoomAt, pivotShift } from './worldZoom'

/** What a map is dragged and zoomed by (`input/CameraPan`): fingers move the view from one pivot to another. */
export interface DraggedView {
  /** The farthest the view may go from the map on show. */
  readonly farZoom: number
  frame(fromX: number, fromY: number, x: number, y: number, ratio: number): void
}

/** The map on show, as the view needs it: its ground, and the size it is drawn at (a room shrinks to fit a phone). */
export interface ViewedGround {
  grid: () => CollisionGrid
  scale: () => number
}

/** The zoom each player chose: it goes along from map to map. */
const preferences = new WeakMap<Phaser.Game, number>()

/** The view over a map, with a farmer on it or not: dragged, zoomed and sent to a place the same way everywhere. */
export class MapCamera extends PixelCamera implements DraggedView {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly ground: ViewedGround,
  ) {
    super(scene.cameras.main)
    this.fitZoom()
  }

  get farZoom(): number {
    return farZoomAt(this.ground.scale())
  }

  /** The zoom they chose, as far as the map on show allows; the choice itself is kept for the next one. */
  fitZoom(): void {
    this.scene.cameras.main.setZoom(clampZoom(preferences.get(this.scene.game) ?? 1, this.farZoom))
  }

  /** The view glides to a world point and stays there. */
  lookAt(x: number, y: number, ms = CAMERA_RECENTRE_MS): void {
    this.glideTo({ x, y }, ms)
  }

  /** The view is on a world point at once (behind a dark screen), and stays there. */
  cutTo(x: number, y: number): void {
    this.follow({ x, y })
  }

  /** A drag of this many art pixels moves the view, which stays over the map. */
  dragBy(dx: number, dy: number): void {
    this.panBy(dx, dy, this.ground.grid(), this.ground.scale())
  }

  /** Move from one screen-space pivot to another, accounting for zoom before and after the gesture. */
  frame(fromX: number, fromY: number, x: number, y: number, ratio: number): void {
    const camera = this.scene.cameras.main
    const before = camera.zoom
    const zoom = clampZoom(before * ratio, this.farZoom)
    if (zoom === before && x === fromX && y === fromY) return
    this.stopFollow()
    if (zoom !== before) {
      camera.setZoom(zoom)
      preferences.set(this.scene.game, zoom)
    }
    this.dragBy(
      pivotShift(fromX, x, camera.width / 2, before, zoom),
      pivotShift(fromY, y, camera.height / 2, before, zoom),
    )
  }
}
