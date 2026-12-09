import type Phaser from 'phaser'
import { CAMERA_FOLLOW_LERP } from '../constants/camera'

/** Something the camera can follow: a sprite, or any point in world (art) pixels. */
export interface CameraTarget {
  readonly x: number
  readonly y: number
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

  constructor(private readonly camera: Phaser.Cameras.Scene2D.Camera) {
    camera.roundPixels = true
    this.focusX = camera.scrollX + camera.width / 2
    this.focusY = camera.scrollY + camera.height / 2
  }

  get following(): boolean {
    return this.target !== null
  }

  /** Starts following, centred on the target at once (as Phaser's startFollow), then gliding after it. */
  follow(target: CameraTarget): void {
    this.target = target
    this.focusX = target.x
    this.focusY = target.y
    this.apply()
  }

  stopFollow(): void {
    this.target = null
  }

  /** Moves the view by a drag of this many art pixels (the world slides with the finger). */
  panBy(dx: number, dy: number): void {
    this.focusX -= dx
    this.focusY -= dy
    this.apply()
  }

  /** Once a frame, before drawing: glide toward the target, then show the focus on whole pixels. */
  update(): void {
    if (this.target) {
      this.focusX += (this.target.x - this.focusX) * CAMERA_FOLLOW_LERP
      this.focusY += (this.target.y - this.focusY) * CAMERA_FOLLOW_LERP
    }
    this.apply()
  }

  private apply(): void {
    const { camera } = this
    // The camera's zoom is 1 (the canvas is in art pixels): its scroll is the focus less half the view.
    camera.setScroll(Math.round(this.focusX - camera.width / 2), Math.round(this.focusY - camera.height / 2))
  }
}
