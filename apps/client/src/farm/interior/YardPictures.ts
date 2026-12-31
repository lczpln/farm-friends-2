import type { GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEPTH } from '../../constants/depth'

/** The yard's own pictures: which is a piece's, and out of the way while a room covers them all. */
export class YardPictures {
  private readonly hidden: Phaser.GameObjects.GameObject[] = []
  private readonly indices = new Map<number, number>()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly yard: GameMap,
    private readonly images: readonly Phaser.GameObjects.Image[],
  ) {}

  imageOf(id: number): Phaser.GameObjects.Image | undefined {
    // A layout edit can reorder the layer. Only scan the yard when its cached index no longer points at this piece.
    let index = this.indices.get(id)
    if (index === undefined || this.yard.pieces[index]?.id !== id) {
      index = this.yard.pieces.findIndex((p) => p.id === id)
      if (index < 0) return undefined
      this.indices.set(id, index)
    }
    return this.images[index]
  }

  /** Skips the opaque yard behind a room. Per-camera exclusions are preserved and `show` restores them. */
  hide(): void {
    const { main } = this.scene.cameras
    const hide = (object: Phaser.GameObjects.GameObject) => {
      if (object.cameraFilter & main.id) return
      this.hidden.push(object)
      object.cameraFilter |= main.id
    }
    this.images.forEach(hide)
    for (const object of this.scene.children.list)
      if ('depth' in object && typeof object.depth === 'number' && object.depth < DEPTH.groundMarkers) hide(object)
  }

  show(): void {
    const { main } = this.scene.cameras
    for (const object of this.hidden) object.cameraFilter &= ~main.id
    this.hidden.length = 0
  }
}
