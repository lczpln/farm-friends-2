import type Phaser from 'phaser'
import { CHIMNEY_SMOKE as SMOKE, CHIMNEYS } from '../constants/ambient'
import { leaningOf, type Leaning } from './leaningImage'
import { pieceNameOf } from './pieceName'
import { PuffFade, puffsTexture } from './RisingPuffs'

/** Where the mouth is in the picture, as shares of it. */
const MOUTH = { x: SMOKE.mouth.x / SMOKE.frame.width, y: SMOKE.mouth.y / SMOKE.frame.height }
/** The plume draws just over its own building and under what stands in front of it. */
const OVER_BUILDING = 0.5
/** Where dishes cook (by the start of the piece's name): no smoke but while its flames are on. A house's hearth never goes out. */
const COOKS = /^(forno_|fogao)/
const FLAMES = '_chama'

interface Plume {
  building: Phaser.GameObjects.Image
  mouth: { x: number; y: number }
  image: Phaser.GameObjects.Image
  fade: PuffFade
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
      const image = scene.add.image(0, 0, puffsTexture(scene, SMOKE), 0)
      this.plumes.push({ building, mouth, image, fade: new PuffFade(), leaning: leaningOf(image) })
    }
  }

  /** Once a frame: `wind` in km/h (negative: to the left of the screen), `storm` 0..1. */
  update(wind: number, storm: number): void {
    const { time, game } = this.scene
    const ms = time.now
    const share = Math.max(-1, Math.min(1, wind / SMOKE.fullKmh))
    for (let i = 0; i < this.plumes.length; i++) {
      const { building, mouth, image, fade, leaning } = this.plumes[i]!
      const lit = !COOKS.test(building.name) || building.frame.name.includes(FLAMES)
      const thickness = fade.update(lit, game.loop.delta) * (1 - storm)
      image.setVisible(building.visible && thickness > 0)
      if (!image.visible) continue
      const side = building.flipX ? -1 : 1
      image
        .setPosition(building.x + side * mouth.x, building.y + mouth.y)
        .setDepth(building.depth + OVER_BUILDING)
        .setAlpha(SMOKE.alpha * building.alpha * thickness)
        .setFlipX(share < 0)
        // Phaser mirrors a picture inside its own box, so the mouth changes sides with it.
        .setOrigin(share < 0 ? 1 - MOUTH.x : MOUTH.x, MOUTH.y)
        // Each chimney is at another point of the loop.
        .setFrame((Math.floor(ms / SMOKE.frameMs) + i * 5) % SMOKE.frames)
      const waver = SMOKE.waver * Math.sin((ms / SMOKE.waverMs) * Math.PI * 2 + i)
      if (leaning) leaning.lean = share * SMOKE.lean + waver
    }
  }

  destroy(): void {
    for (const { image } of this.plumes) image.destroy()
  }
}
