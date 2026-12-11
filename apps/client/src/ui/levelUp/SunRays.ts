import { ART_DENSITY } from '@ff2/shared'
import Phaser from 'phaser'
import { SUN_RAYS } from '../../constants/levelUp'
import { ditherLevel, rayLight, rayTone } from './rayMath'

const BYTE = 255
const CHANNELS = 4

/**
 * The sunflower of gold light behind the level-up medal: painted pixel by pixel in art px (rayMath) and shown at the
 * art density with added light. It turns by repainting a step at a time, so its pixels never leave their grid.
 */
export class SunRays {
  private readonly image: Phaser.GameObjects.Image
  private readonly canvas: Phaser.Textures.CanvasTexture
  private readonly pixels: ImageData
  private readonly side = SUN_RAYS.radius * 2
  /** Each pixel's distance and angle from the middle, worked out once. */
  private readonly distance: Float32Array
  private readonly angle: Float32Array
  private turn = 0
  private stepper?: Phaser.Time.TimerEvent

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
  ) {
    if (scene.textures.exists(SUN_RAYS.key)) scene.textures.remove(SUN_RAYS.key)
    this.canvas = scene.textures.createCanvas(SUN_RAYS.key, this.side, this.side)!
    this.pixels = this.canvas.context.createImageData(this.side, this.side)
    this.distance = new Float32Array(this.side * this.side)
    this.angle = new Float32Array(this.side * this.side)
    const middle = this.side / 2
    for (let y = 0; y < this.side; y++) {
      for (let x = 0; x < this.side; x++) {
        const dx = x + 0.5 - middle
        const dy = y + 0.5 - middle
        this.distance[y * this.side + x] = Math.hypot(dx, dy)
        this.angle[y * this.side + x] = Math.atan2(dy, dx)
      }
    }
    this.image = scene.add
      .image(0, 0, SUN_RAYS.key)
      .setScrollFactor(0)
      .setDepth(depth)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false)
  }

  /** Opens round (`x`, `y`) and starts turning. */
  open(x: number, y: number): void {
    this.paint()
    this.image.setPosition(Math.round(x), Math.round(y)).setVisible(true).setAlpha(0)
    this.image.setScale(ART_DENSITY * SUN_RAYS.openFrom)
    this.scene.tweens.killTweensOf(this.image)
    this.scene.tweens.add({
      targets: this.image,
      alpha: 1,
      scale: ART_DENSITY,
      duration: SUN_RAYS.openMs,
      ease: 'Back.easeOut',
    })
    this.stepper?.remove()
    this.stepper = this.scene.time.addEvent({
      delay: SUN_RAYS.stepMs,
      loop: true,
      callback: () => {
        this.turn += SUN_RAYS.turnPerStep
        this.paint()
      },
    })
  }

  /** Fades away and stops turning. */
  close(): void {
    if (!this.image.visible) return
    this.scene.tweens.killTweensOf(this.image)
    this.scene.tweens.add({
      targets: this.image,
      alpha: 0,
      duration: SUN_RAYS.closeMs,
      onComplete: () => {
        this.stepper?.remove()
        this.stepper = undefined
        this.image.setVisible(false)
      },
    })
  }

  private paint(): void {
    const data = this.pixels.data
    const { levels, maxAlpha, tones } = SUN_RAYS
    for (let y = 0; y < this.side; y++) {
      for (let x = 0; x < this.side; x++) {
        const p = y * this.side + x
        const i = p * CHANNELS
        const angle = this.angle[p]!
        const level = ditherLevel(rayLight(this.distance[p]!, angle, this.turn), x, y, levels)
        if (level === 0) {
          data[i + 3] = 0
          continue
        }
        const colour = tones[rayTone(angle, this.turn)]
        data[i] = (colour >> 16) & BYTE
        data[i + 1] = (colour >> 8) & BYTE
        data[i + 2] = colour & BYTE
        data[i + 3] = Math.round((level / levels) * maxAlpha * BYTE)
      }
    }
    this.canvas.context.putImageData(this.pixels, 0, 0)
    this.canvas.refresh()
  }
}
