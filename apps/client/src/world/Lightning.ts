import { GROUND_TERRAIN, vec2, worldToTile } from '@ff2/shared'
import Phaser from 'phaser'
import { LIGHT_MAP_DEPTH, LIGHT_SHAKE_PAD } from '../constants/lighting'
import { BOLT, LIGHTNING } from '../constants/weather'
import { thunderAfterFlash } from '../audio/weatherMix'
import { prefersReducedMotion } from '../ui/kit/feel'
import { between } from './ambientRandom'
import type { LaidGround } from './GroundLayer'
import {
  boltLines,
  crossesPeople,
  flashShareAt,
  isOpenSpot,
  type BoltLine,
  type BoltPiece,
  type Foot,
} from './lightningLook'
import { readView, type RainView } from './rainField'

/** Over the light map: a flash lights the night too. */
const OVER_LIGHT_MAP = 2
/** Terrains no bolt strikes. */
const CLOSED_TERRAINS = [GROUND_TERRAIN.water, GROUND_TERRAIN.tilled]

/** The place a storm is over, as this frame has it. */
export interface StormPlace {
  /** How far the night is up (0 by day, 1 at full night). */
  night: number
  /** Everybody's feet: no bolt falls on or near them. */
  people: readonly Foot[]
  /** Inside a building the light comes in, never the bolt. */
  indoors: boolean
  /** How far off the storm is, 0 overhead to 1 far (another stretch of the trail): no strike falls nearer. Undefined: no storm. */
  stormAway: number | undefined
}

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
    private readonly laid: LaidGround,
    private readonly pieces: readonly Phaser.GameObjects.Image[],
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

  /** Once a frame. */
  update(timeMs: number, deltaMs: number, place: StormPlace): void {
    this.light(deltaMs)
    const { stormAway } = place
    if (stormAway === undefined) {
      this.nextAt = undefined
      return
    }
    this.nextAt ??= timeMs + between(stormAway > 0 ? LIGHTNING.approachMs : LIGHTNING.everyMs)
    if (timeMs < this.nextAt || timeMs < (quietUntil.get(this.scene) ?? 0)) return
    this.nextAt = timeMs + between(LIGHTNING.everyMs)
    this.strike(stormAway + (1 - stormAway) * Math.random(), place, 1 - stormAway)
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
    this.bolt.setAlpha(share).setVisible(this.bolt.visible && this.litMs < LIGHTNING.boltEndsMs)
  }

  /** `distance`: 0 overhead, 1 far; `lit`: the share of its light that reaches a place the storm is not over. */
  private strike(distance: number, place: StormPlace, lit: number): void {
    this.flashes += 1
    this.litMs = 0
    const overhead = LIGHTNING.nearAlpha + (LIGHTNING.nearNightAlpha - LIGHTNING.nearAlpha) * place.night
    this.peak = (overhead + (LIGHTNING.farAlpha - overhead) * distance) * lit
    const { near, delayMs } = thunderAfterFlash(distance)
    if (!this.calm) {
      if (distance < LIGHTNING.boltWithin && !place.indoors) this.drawBolt(place.people)
      if (near) this.scene.time.delayedCall(delayMs, () => this.shake())
    }
    this.onFlash(distance)
  }

  private shake(): void {
    const camera = this.scene.cameras.main
    camera.shake(LIGHTNING.shakeMs, LIGHTNING.shakePx / Math.max(1, camera.width))
  }

  /** Draws the bolt once; its light then only fades (drawn in world px, so it stays where it struck). */
  private drawBolt(people: readonly Foot[]): void {
    const lines = this.findBolt(people)
    if (!lines) return
    const [trunk, ...branches] = lines
    const toX = trunk![trunk!.length - 2]!
    const toY = trunk![trunk!.length - 1]!
    this.bolt.clear().setVisible(true)
    this.bolt.fillStyle(BOLT.glow, BOLT.glowAlpha)
    stampBolt(this.bolt, trunk!, BOLT.glowPx)
    this.stampFoot(toX, toY, BOLT.footWidthPx, BOLT.footHeightPx)
    this.bolt.fillStyle(BOLT.core, 1)
    stampBolt(this.bolt, trunk!, BOLT.corePx)
    this.stampFoot(toX, toY, BOLT.footWidthPx / 2, BOLT.corePx)
    for (const branch of branches) stampBolt(this.bolt, branch, BOLT.branchPx)
  }

  /** A bolt down to open ground in view, over nobody; undefined when a few throws find no such place. */
  private findBolt(people: readonly Foot[]): BoltLine[] | undefined {
    const { x, y, width, height } = readView(this.view, this.scene.cameras.main)
    const top = y - height / 2
    const pieces = this.pieces.filter((piece) => piece.visible && piece.displayHeight > BOLT.lowPiecePx).map(boltPiece)
    for (let n = 0; n < BOLT.tries; n++) {
      const spot = {
        x: x + (Math.random() * 2 - 1) * BOLT.landAside * width,
        y: top + between(BOLT.landDown) * height,
      }
      if (!this.isOpenGround(spot) || !isOpenSpot(spot, pieces, people)) continue
      const fromX = spot.x + (Math.random() * 2 - 1) * width * 0.16
      const lines = boltLines(fromX, top - BOLT.stepPx, spot.x, spot.y, Math.random)
      if (!crossesPeople(lines, people)) return lines
    }
    return undefined
  }

  /** On the map, and neither water nor a plot (nothing of the farmer's is ever struck). */
  private isOpenGround(spot: Foot): boolean {
    const at = worldToTile(spot.x, spot.y, vec2())
    const u = Math.floor(at.x)
    const v = Math.floor(at.y)
    const { laid } = this
    // One cell in from the edge, so the glow at its foot never hangs over the bank.
    const inland = laid.isLaid(u - 1, v - 1) && laid.isLaid(u + 1, v + 1)
    return inland && !CLOSED_TERRAINS.some((terrain) => laid.ground.touches(u, v, terrain))
  }

  /** The flat glow on the ground: rows of an ellipse, on the art grid. */
  private stampFoot(x: number, y: number, width: number, height: number): void {
    const grid = BOLT.corePx
    for (let row = -height / 2; row < height / 2; row += grid) {
      const share = (row + grid / 2) / (height / 2)
      const half = Math.round((Math.sqrt(Math.max(0, 1 - share * share)) * width) / 2 / grid) * grid
      this.bolt.fillRect(Math.round(x / grid) * grid - half, Math.round((y + row) / grid) * grid, half * 2, grid)
    }
  }
}

function boltPiece(piece: Phaser.GameObjects.Image): BoltPiece {
  const left = piece.x - piece.displayOriginX
  const top = piece.y - piece.displayOriginY
  return { x: piece.x, y: piece.y, left, top, right: left + piece.displayWidth, bottom: top + piece.displayHeight }
}

/** A line as square art pixels `size` wide on the art grid, never a smooth stroke. */
export function stampBolt(bolt: Phaser.GameObjects.Graphics, line: BoltLine, size: number): void {
  const grid = Math.min(size, BOLT.corePx)
  for (let n = 2; n < line.length; n += 2) {
    const [x0, y0, x1, y1] = [line[n - 2]!, line[n - 1]!, line[n]!, line[n + 1]!]
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / grid))
    for (let s = 0; s < steps; s++) {
      const x = Math.round((x0 + ((x1 - x0) * s) / steps) / grid) * grid
      const y = Math.round((y0 + ((y1 - y0) * s) / steps) / grid) * grid
      bolt.fillRect(x - (size - grid) / 2, y - (size - grid) / 2, size, grid)
    }
  }
}

const quietUntil = new WeakMap<Phaser.Scene, number>()

/** Keep random storm flashes away from the player strike. */
export function holdStormFlashes(scene: Phaser.Scene, ms: number): void {
  quietUntil.set(scene, scene.time.now + ms)
}
