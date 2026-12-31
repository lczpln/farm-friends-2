import type { Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'

type Image = Phaser.GameObjects.Image
export type RoomPicture = Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc

interface Placed {
  /** Its foot (art px) in the room drawn at full size. */
  at: Vec2
  /** Its own size in that room. */
  size: number
}

/** Pictures standing in a room, placed and sized with it: a room shrinks to fit a narrow phone. */
export class RoomPictures {
  private readonly placed = new Map<RoomPicture, Placed>()
  private scale = 1

  add<P extends RoomPicture>(picture: P, { x, y }: Vec2, size = 1): P {
    const placed = { at: { x, y }, size }
    this.placed.set(picture, placed)
    this.place(picture, placed)
    return picture
  }

  fit(scale: number): void {
    this.scale = scale
    for (const [picture, placed] of this.placed) this.place(picture, placed)
  }

  /** Every picture is gone; others may be added after. */
  clear(): void {
    for (const picture of this.placed.keys()) picture.destroy()
    this.placed.clear()
  }

  private place(picture: RoomPicture, { at, size }: Placed): void {
    picture.setScale(this.scale * size).setPosition(at.x * this.scale, at.y * this.scale)
  }
}
