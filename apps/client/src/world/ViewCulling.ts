import type Phaser from 'phaser'
import { holds, overlaps, VIEW_MARGIN_PX, viewOf } from './viewWindow'
import type { WorldBounds } from './worldBounds'

/**
 * Keeps only the still things near the view on the scene's lists: a long map (the trail with every farm's gate, #671)
 * has thousands of trees and fence runs, and each one on the lists costs a draw and a wind frame even far off the
 * screen. They are looked at again only when the view leaves the ground already covered.
 */
export class ViewCulling {
  private readonly things: { image: Phaser.GameObjects.Image; box: WorldBounds; listed: boolean }[] = []
  private covered: WorldBounds | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    images: readonly Phaser.GameObjects.Image[],
  ) {
    for (const image of images) this.add(image)
  }

  /** A thing that came to stand on the map while it is played (a gate raised on the trail). */
  add(image: Phaser.GameObjects.Image): void {
    const { x, y, width, height } = image.getBounds()
    this.things.push({ image, box: { x, y, width, height }, listed: true })
    this.covered = undefined
  }

  /** Call before destroying a thing. */
  remove(image: Phaser.GameObjects.Image): void {
    const index = this.things.findIndex((thing) => thing.image === image)
    if (index >= 0) this.things.splice(index, 1)
  }

  /** Once a frame, after the camera moved. */
  update(): void {
    const camera = this.scene.cameras.main
    if (this.covered && holds(this.covered, viewOf(camera))) return
    const covered = viewOf(camera, VIEW_MARGIN_PX)
    this.covered = covered
    for (const thing of this.things) {
      const near = overlaps(covered, thing.box)
      if (near === thing.listed) continue
      thing.listed = near
      if (near) thing.image.addToDisplayList()
      else thing.image.removeFromDisplayList()
    }
  }
}
