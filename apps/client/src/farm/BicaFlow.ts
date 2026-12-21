import type Phaser from 'phaser'
import { REPAIR_FRAMES } from '@ff2/shared'

// Pixel offsets from the shared atlas pivot. The baked end trickles in bica_nivel3
// sit at x=56 and 141 (17 px apart per mouth), following the 2:1 channel.
const STEP_MS = 120
const RUN_MS = 2400
const DROP_MS = 240
const WATER = 0x68b8d5
const FOAM = 0xd8f8ff

/** One morning pulse. Only the live watering event (#277) should start it, never loading a farm. */
export class BicaFlow {
  private layer?: Phaser.GameObjects.Graphics

  play(image: Phaser.GameObjects.Image) {
    const level = REPAIR_FRAMES.bica?.indexOf(image.frame.name) ?? -1
    if (level < 1 || this.layer?.active || !image.visible) return
    const frame = image.frame
    const layer = image.scene.add.graphics()
    this.layer = layer
    const start = image.scene.time.now
    const draw = () => {
      const age = image.scene.time.now - start
      if (
        !image.active ||
        !image.visible ||
        image.frame !== frame ||
        age >= RUN_MS + STEP_MS * (level * 2 - 1) + DROP_MS
      ) {
        layer.destroy()
        return
      }
      layer
        .clear()
        .setPosition(image.x, image.y)
        .setDepth(image.depth + 0.001)
        .setScale(image.scaleX, image.scaleY)
        .setAlpha(image.alpha)
      for (let i = 0; i < level * 2; i++) {
        const t = age - i * STEP_MS
        if (t >= 0 && t < RUN_MS + DROP_MS) stream(layer, 27 + i * 17, Math.round(-4 + i * 8.5), t)
      }
    }
    draw()
    const timer = image.scene.time.addEvent({ delay: 50, loop: true, callback: draw })
    layer.once('destroy', () => timer.remove())
  }
}

function stream(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number) {
  const top = Math.floor(15 * Math.max(0, (t - RUN_MS) / DROP_MS) ** 2)
  const bottom = Math.round(15 * Math.min(1, t / DROP_MS) ** 2)
  if (bottom > top) {
    g.fillStyle(WATER, 0.9).fillRect(x, y + top, 2, bottom - top)
    const glint = Math.floor(15 * ((t % DROP_MS) / DROP_MS) ** 2)
    if (glint >= top && glint < bottom) g.fillStyle(FOAM).fillRect(x, y + glint, 1, Math.min(3, bottom - glint))
  }
  if (t < DROP_MS) return
  const phase = (t % 400) / 400
  const spread = Math.round(phase * 5)
  g.fillStyle(WATER, 0.65)
    .fillRect(x - 3, y + 15, 8, 2)
    .fillRect(x - 1, y + 14, 4, 4)
  g.fillStyle(FOAM, 1 - phase).fillRect(x - spread, y + 15, 2 + spread * 2, 1)
  const splash = Math.round(12 * phase * (1 - phase))
  g.fillRect(x - 2 - spread, y + 14 - splash, 2, 1).fillRect(x + 3 + spread, y + 15 - splash, 1, 2)
}
