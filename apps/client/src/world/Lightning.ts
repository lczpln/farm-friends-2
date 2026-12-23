import Phaser from 'phaser'
import { LIGHT_MAP_DEPTH, LIGHT_SHAKE_PAD } from '../constants/lighting'
import { BOLT, LIGHTNING } from '../constants/weather'
import { thunderAfterFlash } from '../audio/weatherMix'
import { prefersReducedMotion } from '../ui/kit/feel'
import { between } from './ambientRandom'
import { boltLines, flashShareAt, type BoltLine } from './lightningLook'
import { readView, type RainView } from './rainField'

/** Over the light map: a flash lights the night too. */
const OVER_LIGHT_MAP = 2

/**
 * A storm's lightning (#304): now and then a cold light over the whole view, by how far the strike is. A near one also
 * shows its bolt, and its thunder shakes the view as it arrives. `onFlash` tells whoever plays the thunder (#309).
 */
export class Lightning {
  private readonly flash: Phaser.GameObjects.Rectangle
  private readonly bolt: Phaser.GameObjects.Graphics
  private readonly view: RainView = { x: 0, y: 0, width: 0, height: 0 }
  private readonly calm = prefersReducedMotion()
  private readonly curve = this.calm ? LIGHTNING.calmCurve : LIGHTNING.curve
  private readonly lastsMs = this.curve[this.curve.length - 1]![0]
  private nextAt: number | undefined
  /** Time since the last strike. */
  private litMs = Infinity
  private peak = 0
  private flashes = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onFlash: (distance: number) => void = () => undefined,
  ) {
    const depth = LIGHT_MAP_DEPTH + OVER_LIGHT_MAP
    this.flash = scene.add
      .rectangle(0, 0, 1, 1, LIGHTNING.colour)
      .setDepth(depth)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false)
    this.bolt = scene.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.ADD).setVisible(false)
  }

  /** Flashes so far (scripted checks). */
  get count(): number {
    return this.flashes
  }

  /** Once a frame: `storm` whether a storm is over the place. */
  update(storm: boolean, timeMs: number, deltaMs: number): void {
    this.light(deltaMs)
    if (!storm) {
      this.nextAt = undefined
      return
    }
    this.nextAt ??= timeMs + between(LIGHTNING.everyMs)
    if (timeMs < this.nextAt) return
    this.nextAt = timeMs + between(LIGHTNING.everyMs)
    this.strike(Math.random())
  }

  /** The last strike's light now, over the view as it is this frame (it may be dragged under the flash). */
  private light(deltaMs: number): void {
    if (this.litMs >= this.lastsMs) return
    this.litMs += deltaMs
    const share = flashShareAt(this.curve, this.litMs)
    const { x, y, width, height } = readView(this.view, this.scene.cameras.main)
    this.flash
      .setPosition(x, y)
      .setSize(width + LIGHT_SHAKE_PAD * 2, height + LIGHT_SHAKE_PAD * 2)
      .setAlpha(this.peak * share)
      .setVisible(share > 0)
    this.bolt.setAlpha(share).setVisible(this.bolt.visible && share > 0)
  }

  /** `distance`: 0 overhead, 1 far. */
  private strike(distance: number): void {
    this.flashes += 1
    this.litMs = 0
    this.peak = LIGHTNING.nearAlpha + (LIGHTNING.farAlpha - LIGHTNING.nearAlpha) * distance
    const { near, delayMs } = thunderAfterFlash(distance)
    if (!this.calm) {
      if (distance < LIGHTNING.boltWithin) this.drawBolt()
      if (near) this.scene.time.delayedCall(delayMs, () => this.shake())
    }
    this.onFlash(distance)
  }

  private shake(): void {
    const camera = this.scene.cameras.main
    camera.shake(LIGHTNING.shakeMs, LIGHTNING.shakePx / Math.max(1, camera.width))
  }

  /** Draws the bolt once; its light then only fades (drawn in world px, so it stays where it struck). */
  private drawBolt(): void {
    const { x, y, width, height } = readView(this.view, this.scene.cameras.main)
    const side = Math.random() < 0.5 ? -1 : 1
    const toX = x + side * between(BOLT.landFromCentre) * width
    const toY = y - height / 2 + between(BOLT.landDown) * height
    const fromX = toX + (Math.random() * 2 - 1) * width * BOLT.landFromCentre.min
    const lines = boltLines(fromX, y - height / 2 - BOLT.stepPx, toX, toY, Math.random)
    this.bolt.clear().setVisible(true)
    this.bolt.fillStyle(BOLT.glow, BOLT.glowAlpha)
    for (const line of lines) this.stamp(line, BOLT.glowPx)
    this.bolt.fillStyle(BOLT.core, 1)
    for (const line of lines) this.stamp(line, BOLT.corePx)
  }

  /** A line as square art pixels `size` wide on the art grid, never a smooth stroke. */
  private stamp(line: BoltLine, size: number): void {
    const grid = BOLT.corePx
    for (let n = 2; n < line.length; n += 2) {
      const [x0, y0, x1, y1] = [line[n - 2]!, line[n - 1]!, line[n]!, line[n + 1]!]
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / grid))
      for (let s = 0; s < steps; s++) {
        const x = Math.round((x0 + ((x1 - x0) * s) / steps) / grid) * grid
        const y = Math.round((y0 + ((y1 - y0) * s) / steps) / grid) * grid
        this.bolt.fillRect(x - (size - grid) / 2, y - (size - grid) / 2, size, grid)
      }
    }
  }
}
