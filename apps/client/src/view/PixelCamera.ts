import type { CollisionGrid } from '@ff2/shared'
import { clampFocus } from './worldZoom'
import type Phaser from 'phaser'
import { CAMERA_FOLLOW_LERP } from '../constants/camera'

/** Something the camera can follow: a sprite, or any point in world (art) pixels. */
export interface CameraTarget {
  readonly x: number
  readonly y: number
}

/** What the view may be centred on in a room (art px): a stretch across it, at one height. */
export interface ViewStretch {
  left: number
  right: number
  y: number
}

/** A glide back to the target: from where the view was, eased over `ms`. */
interface Glide {
  fromX: number
  fromY: number
  elapsedMs: number
  ms: number
}

/** Slow start, slow end: the view leaves gently and settles on the target without a jolt. */
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

/**
 * The scene's camera, kept on whole art pixels. Phaser's own follow leaves the scroll fractional, and with
 * `roundPixels` every object then rounds on its own: as the camera glides, fences, buckets and the farmer snap to the
 * next pixel at different moments and the world seems to wobble. Here the follow and the pans move a float focus,
 * and the camera only ever shows it rounded, so the whole picture steps together.
 */
export class PixelCamera {
  private focusX: number
  private focusY: number
  private target: CameraTarget | null = null
  private glide: Glide | null = null

  constructor(private readonly camera: Phaser.Cameras.Scene2D.Camera) {
    camera.roundPixels = true
    this.focusX = camera.scrollX + camera.width / 2
    this.focusY = camera.scrollY + camera.height / 2
  }

  get following(): boolean {
    return this.target !== null
  }

  /** Whether the view is still on its way to where `glideTo` sent it. */
  get gliding(): boolean {
    return this.glide !== null
  }

  /** Starts following, centred on the target at once (as Phaser's startFollow), then gliding after it. */
  follow(target: CameraTarget): void {
    this.target = target
    this.glide = null
    this.focusX = target.x
    this.focusY = target.y
    this.apply()
  }

  /** Glides to where a world point stands `share` down the view (0 its top, 0.5 its middle), and stays there. */
  glideToShare({ x, y }: CameraTarget, share: number, ms: number): void {
    this.glideTo({ x, y: y - (share - 0.5) * this.camera.worldView.height }, ms)
  }

  /** Glides from where the view is to the target over `ms` (eased, the target may move meanwhile), then follows it. */
  glideTo(target: CameraTarget, ms: number): void {
    this.target = target
    this.glide = { fromX: this.focusX, fromY: this.focusY, elapsedMs: 0, ms }
  }

  stopFollow(): void {
    this.target = null
    this.glide = null
  }

  /** Moves the view by a drag of this many art pixels (the world slides with the finger). */
  panBy(dx: number, dy: number, grid?: CollisionGrid): void {
    const x = this.focusX - dx
    const y = this.focusY - dy
    const point = grid ? clampFocus(x, y, grid) : { x, y }
    this.focusX = point.x
    this.focusY = point.y
    this.apply()
  }

  /**
   * Keeps the view on a room, never past its ends: what it is centred on stays between `left` and `right`, at `y`. The
   * next drag or glide starts from what is shown, so a drag at the end moves the view back at once.
   */
  keepWithin({ left, right, y }: ViewStretch): void {
    this.focusX = Math.max(left, Math.min(right, this.focusX))
    this.focusY = y
    this.apply()
  }

  /** Once a frame, before drawing: glide toward the target, then show the focus on whole pixels. */
  update(deltaMs: number): void {
    const { target, glide } = this
    if (target && glide) {
      glide.elapsedMs += deltaMs
      const share = easeInOutCubic(Math.min(1, glide.elapsedMs / glide.ms))
      this.focusX = glide.fromX + (target.x - glide.fromX) * share
      this.focusY = glide.fromY + (target.y - glide.fromY) * share
      if (glide.elapsedMs >= glide.ms) this.glide = null
    } else if (target) {
      this.focusX += (target.x - this.focusX) * CAMERA_FOLLOW_LERP
      this.focusY += (target.y - this.focusY) * CAMERA_FOLLOW_LERP
    }
    this.apply()
  }

  private apply(): void {
    const { camera } = this
    // Phaser zooms around its centre, so scroll is the focus less half the view.
    camera.setScroll(Math.round(this.focusX - camera.width / 2), Math.round(this.focusY - camera.height / 2))
  }
}
