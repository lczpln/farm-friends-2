import type Phaser from 'phaser'
import { AMBIENT_TEXTURE, CHIMNEY_SMOKE as SMOKE, CHIMNEYS } from '../constants/ambient'
import { leaningOf, type Leaning } from './leaningImage'
import { pieceNameOf } from './pieceName'
import { paintSmoke } from './smokeShape'

/** Where the mouth is in the picture, as shares of it. */
const MOUTH = { x: SMOKE.mouth.x / SMOKE.frame.width, y: SMOKE.mouth.y / SMOKE.frame.height }
/** The plume draws just over its own building and under what stands in front of it. */
const OVER_BUILDING = 0.5

interface Plume {
  building: Phaser.GameObjects.Image
  mouth: { x: number; y: number }
  image: Phaser.GameObjects.Image
  leaning: Leaning | undefined
}

/**
 * Smoke over the houses with a hearth and the forge (Lucas 2026-12-24), leaning with the wind. It follows a house its
 * owner moves, and a storm puts it out (critic: under that rain it reads as steam).
 */
export class ChimneySmoke {
  private readonly plumes: Plume[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    pieces: readonly Phaser.GameObjects.Image[],
  ) {
    for (const building of pieces) {
      const mouth = CHIMNEYS[pieceNameOf(building)]
      if (!mouth) continue
      const image = scene.add.image(0, 0, smokeTexture(scene), 0)
      this.plumes.push({ building, mouth, image, leaning: leaningOf(image) })
    }
  }

  /** Once a frame: `wind` in km/h (negative: to the left of the screen), `storm` 0..1. */
  update(wind: number, storm: number): void {
    const ms = this.scene.time.now
    const share = Math.max(-1, Math.min(1, wind / SMOKE.fullKmh))
    for (let i = 0; i < this.plumes.length; i++) {
      const { building, mouth, image, leaning } = this.plumes[i]!
      const lit = !building.name.startsWith('forno_') || building.frame.name.startsWith('forno_chama')
      image.setVisible(lit && building.visible && storm < 1)
      if (!image.visible) continue
      const side = building.flipX ? -1 : 1
      image
        .setPosition(building.x + side * mouth.x, building.y + mouth.y)
        .setDepth(building.depth + OVER_BUILDING)
        .setAlpha(SMOKE.alpha * building.alpha * (1 - storm))
        .setFlipX(share < 0)
        // Phaser mirrors a picture inside its own box, so the mouth changes sides with it.
        .setOrigin(share < 0 ? 1 - MOUTH.x : MOUTH.x, MOUTH.y)
        // Each chimney is at another point of the loop.
        .setFrame((Math.floor(ms / SMOKE.frameMs) + i * 5) % SMOKE.frames)
      const waver = SMOKE.waver * Math.sin((ms / SMOKE.waverMs) * Math.PI * 2 + i)
      if (leaning) leaning.lean = share * SMOKE.lean + waver
    }
  }
}

/** The smoke loop's sheet, painted once per game. */
function smokeTexture(scene: Phaser.Scene): string {
  const key = AMBIENT_TEXTURE.smoke
  if (scene.textures.exists(key)) return key
  const { width, height } = SMOKE.frame
  const sheet = scene.textures.createCanvas(key, width * SMOKE.frames, height)!
  const pixels = sheet.context.createImageData(width, height)
  for (let frame = 0; frame < SMOKE.frames; frame++) {
    pixels.data.fill(0)
    paintSmoke(frame, (x, y, colour, alpha) => {
      if (x < 0 || y < 0 || x >= width || y >= height) return
      const at = (y * width + x) * 4
      pixels.data[at] = colour >> 16
      pixels.data[at + 1] = (colour >> 8) & 0xff
      pixels.data[at + 2] = colour & 0xff
      pixels.data[at + 3] = Math.round(alpha * 0xff)
    })
    sheet.context.putImageData(pixels, frame * width, 0)
    sheet.add(frame, 0, frame * width, 0, width, height)
  }
  sheet.refresh()
  return key
}
