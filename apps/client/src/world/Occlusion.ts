import type Phaser from 'phaser'
import { OCCLUDER_ALPHA, OCCLUDER_FADE_PER_MS, PLAYER_BODY_LIFT } from '../constants/worldFeel'
import type { Player } from '../entities/Player'

/** Something drawn over the ground that can hide the player: its pictures, screen box and foot (world px). */
export interface Occluder {
  objects: readonly { setAlpha(alpha: number): unknown }[]
  bounds: Phaser.Geom.Rectangle
  /** World y of its foot: it is in front of the player when this is below the player's foot. */
  footY: number
}

/**
 * Keeps the player visible behind houses and trees: a piece in front of the player that covers their body fades to
 * OCCLUDER_ALPHA, and back when they walk out. Cheap: a rectangle test per piece per frame.
 */
export class Occlusion {
  private readonly occluders: Occluder[] = []
  private readonly alphas: number[] = []

  constructor(private readonly player: Player) {}

  add(occluder: Occluder): void {
    this.occluders.push(occluder)
    this.alphas.push(1)
  }

  /** Pieces whose image is their whole picture (map pieces: the image's foot is its origin). */
  addImages(images: readonly Phaser.GameObjects.Image[]): void {
    for (const image of images) this.add({ objects: [image], bounds: image.getBounds(), footY: image.y })
  }

  update(deltaMs: number): void {
    const sprite = this.player.sprite
    const x = sprite.x
    const y = sprite.y - PLAYER_BODY_LIFT
    const step = deltaMs * OCCLUDER_FADE_PER_MS
    this.occluders.forEach((occluder, i) => {
      const hides = occluder.footY > sprite.y && occluder.bounds.contains(x, y)
      const target = hides ? OCCLUDER_ALPHA : 1
      const alpha = this.alphas[i]!
      if (alpha === target) return
      const next = alpha < target ? Math.min(target, alpha + step) : Math.max(target, alpha - step)
      this.alphas[i] = next
      for (const object of occluder.objects) object.setAlpha(next)
    })
  }
}
