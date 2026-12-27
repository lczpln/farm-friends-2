import type Phaser from 'phaser'
import { PUFF_FADE_MS, type PuffLook } from '../constants/ambient'
import { paintPuffs } from './puffShape'

/** A loop of soft puffs rising from a point, such as the steam over a pan. */
export class RisingPuffs {
  private readonly image: Phaser.GameObjects.Image
  private readonly fade = new PuffFade()

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly look: PuffLook,
  ) {
    const { frame, mouth } = look
    this.image = scene.add
      .image(0, 0, puffsTexture(scene, look), 0)
      .setOrigin(mouth.x / frame.width, mouth.y / frame.height)
  }

  /** Once a frame: whether it rises, and from where (world px). */
  update(rising: boolean, x: number, y: number, depth: number): void {
    const { time, game } = this.scene
    const { frameMs, frames, alpha } = this.look
    this.image
      .setPosition(x, y)
      .setDepth(depth)
      .setAlpha(alpha * this.fade.update(rising, game.loop.delta))
      .setFrame(Math.floor(time.now / frameMs) % frames)
  }

  destroy(): void {
    this.image.destroy()
  }
}

/** How much of a column of puffs there is, 0 to 1: it thickens as the fire catches and thins away once it is out. */
export class PuffFade {
  private share?: number

  /** Once a frame. The first time, it is taken as if it had always been so. */
  update(rising: boolean, deltaMs: number): number {
    const target = Number(rising)
    const step = deltaMs / PUFF_FADE_MS
    const share = this.share ?? target
    this.share = share + Math.max(-step, Math.min(step, target - share))
    return this.share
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
