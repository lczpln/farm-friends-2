import type Phaser from 'phaser'
import type { PuffLook } from '../constants/ambient'
import { paintPuffs } from './puffShape'

/** A loop of soft puffs rising from a point, such as the steam over a pan. */
export class RisingPuffs {
  private readonly image: Phaser.GameObjects.Image

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly look: PuffLook,
  ) {
    const { frame, mouth } = look
    this.image = scene.add
      .image(0, 0, puffsTexture(scene, look), 0)
      .setOrigin(mouth.x / frame.width, mouth.y / frame.height)
      .setVisible(false)
  }

  /** Once a frame: where it rises from (world px), while it does. */
  update(rising: boolean, x: number, y: number, depth: number): void {
    this.image.setVisible(rising)
    if (!rising) return
    const { frameMs, frames, alpha } = this.look
    this.image
      .setPosition(x, y)
      .setDepth(depth)
      .setAlpha(alpha)
      .setFrame(Math.floor(this.scene.time.now / frameMs) % frames)
  }

  destroy(): void {
    this.image.destroy()
  }
}

/** The loop's sheet, painted once per game. */
export function puffsTexture(scene: Phaser.Scene, look: PuffLook): string {
  const { texture, frame, frames } = look
  if (scene.textures.exists(texture)) return texture
  const { width, height } = frame
  const sheet = scene.textures.createCanvas(texture, width * frames, height)!
  const pixels = sheet.context.createImageData(width, height)
  for (let index = 0; index < frames; index++) {
    pixels.data.fill(0)
    paintPuffs(look, index, (x, y, colour, alpha) => {
      if (x < 0 || y < 0 || x >= width || y >= height) return
      const at = (y * width + x) * 4
      pixels.data[at] = colour >> 16
      pixels.data[at + 1] = (colour >> 8) & 0xff
      pixels.data[at + 2] = colour & 0xff
      pixels.data[at + 3] = Math.round(alpha * 0xff)
    })
    sheet.context.putImageData(pixels, index * width, 0)
    sheet.add(index, 0, index * width, 0, width, height)
  }
  sheet.refresh()
  return texture
}
