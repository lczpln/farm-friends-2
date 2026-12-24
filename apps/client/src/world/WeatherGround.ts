import { GROUND_TERRAIN, tileToWorld, vec2, worldToTile, type SkyReading } from '@ff2/shared'
import type Phaser from 'phaser'
import { EFFECT, type EffectArt } from '../constants/effects'
import { DEW, FROST, PUDDLES, RIME_CHANGE } from '../constants/weather'
import { addStripAnimation, LOOP_FOREVER, stripFrameNames } from '../entities/asepriteSheet'
import type { LaidGround } from './GroundLayer'
import { pieceNameOf } from './pieceName'
import { cellDice, dewShareAt, frostPatchAt, frostShareAt, rimeShareOf } from './weatherLook'

/** On the ground tiles and their fades, under the shadows: rime, then puddles over it. */
const RIME_DEPTH = 0.7
const PUDDLE_DEPTH = 0.8
/** Dew glints on the plots: over the ground and the shadows, under anything standing. */
const DEW_DEPTH = 1.65
/** A cell's middle, as a share of the cell. */
const CELL_CENTRE = 0.5
/** How often the dew glints move to plots in view (ms). */
const DEW_SHUFFLE_MS = 4000
const PUDDLE_ARTS: readonly EffectArt[] = [EFFECT.puddleSmall, EFFECT.puddleMedium, EFFECT.puddleLarge]
/** The rime's opacity moves in steps of this share, so a melting morning touches the bobs a few dozen times. */
const RIME_STEPS = 32

interface RimeCell {
  bob: Phaser.GameObjects.Bob
  frostiness: number
}

interface Puddle {
  image: Phaser.GameObjects.Image
  art: EffectArt
  frames: string[]
  u: number
  v: number
}

/** What the weather leaves on the ground of a place. */
export interface GroundWeather {
  /** Once a frame: the sky over the farmer, the server's time and the Brasília minute for the morning things. */
  update(sky: SkyReading, now: number, minute: number): void
  /** Whether a puddle shows on cell (u, v) now. */
  puddleAt(u: number, v: number): boolean
  /** Shown puddles (scripted checks). */
  readonly puddlesShown: number
}

/** The cells of a map under one sky: from `u0` up to `u1`, not included, with this many places for a puddle. */
export interface GroundPart {
  u0: number
  u1: number
  puddles: number
}

/**
 * What the weather leaves on the ground (#304): rime over plots and in patches on the grass on a frost morning (thickest in the shade
 * at the foot of trees and fences, melting there last), puddles on paths
 * and bare soil after rain fading over two hours, dew glinting on the plots at dawn. Built once (a blitter for the
 * rime at the first frost, a few pooled images and sprites); a frame only sets opacities and frames.
 */
export class WeatherGround implements GroundWeather {
  private rime: Phaser.GameObjects.Blitter | undefined
  private readonly puddles: Puddle[] = []
  private readonly dew: Phaser.GameObjects.Sprite[] = []
  private readonly rimeCells: RimeCell[] = []
  private rimeShown = 0
  private readonly plots: { x: number; y: number }[] = []
  private lastDewShuffle = Number.NEGATIVE_INFINITY
  private lastRainAt: number | undefined

  /** `pieces`: what stands on the map, for the shade where rime lies thickest. `part`: its cells, all of them by default. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly laid: LaidGround,
    private readonly pieces: readonly Phaser.GameObjects.Image[],
    private readonly part: GroundPart = { u0: 0, u1: laid.ground.width, puddles: PUDDLES.max },
  ) {
    const puddleCells: { x: number; y: number; u: number; v: number }[] = []
    this.eachCell((u, v, x, y, terrain) => {
      if (terrain === GROUND_TERRAIN.tilled) this.plots.push({ x, y })
      if (terrain === GROUND_TERRAIN.path) puddleCells.push({ x, y, u, v })
    })
    this.addPuddles(puddleCells)
    if (this.plots.length === 0 || !addStripAnimation(scene, EFFECT.dew.key, LOOP_FOREVER)) return
    for (let n = 0; n < DEW.pool; n++) {
      this.dew.push(
        scene.add
          .sprite(0, 0, EFFECT.dew.key)
          .setOrigin(...EFFECT.dew.origin)
          .setDepth(DEW_DEPTH)
          .setVisible(false),
      )
    }
  }

  update(sky: SkyReading, now: number, minute: number): void {
    if (sky.rainMm >= PUDDLES.formFromMm) this.lastRainAt = now
    this.updateRime(frostShareAt(sky.frost, minute))
    this.updatePuddles(this.lastRainAt === undefined ? undefined : now - this.lastRainAt)
    this.updateDew(dewShareAt(sky.dew, minute), this.scene.time.now)
  }

  /** Nothing of it shows until the next `update`: a part of a long map the view has left. */
  hide(): void {
    this.updateRime(0)
    this.updatePuddles(undefined)
  }

  /** Runs over the part's cells that show, with each one's middle (world px) and terrain. */
  private eachCell(visit: (u: number, v: number, x: number, y: number, terrain: string | undefined) => void): void {
    const at = vec2()
    const { ground } = this.laid
    for (let v = 0; v < ground.height; v++) {
      for (let u = this.part.u0; u < this.part.u1; u++) {
        if (!this.laid.isLaid(u, v)) continue
        tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, at)
        visit(u, v, at.x, at.y, ground.terrainOf(u, v))
      }
    }
  }

  /** The rime, laid at the first frost: a frost is rare, and it takes a bob for every other cell of grass. */
  private layRime(): Phaser.GameObjects.Blitter | undefined {
    const frame = stripFrameNames(this.scene, EFFECT.rime.key)[0]
    if (!frame) return undefined
    const { width, height } = this.scene.textures.getFrame(EFFECT.rime.key, frame)
    const rime = this.scene.add.blitter(0, 0, EFFECT.rime.key, frame).setDepth(RIME_DEPTH).setAlpha(FROST.alpha)
    const shade = shadeCellsOf(this.pieces, this.part)
    this.eachCell((u, v, x, y, terrain) => {
      const plot = terrain === GROUND_TERRAIN.tilled
      if (!plot && terrain !== GROUND_TERRAIN.grass) return
      const frostiness = plot ? 1 : frostPatchAt(u, v) + (shade.has(cellKey(u, v)) ? FROST.shadeBonus : 0)
      if (frostiness < FROST.patchFrom) return
      const left = Math.round(x - EFFECT.rime.origin[0] * width)
      const top = Math.round(y - EFFECT.rime.origin[1] * height)
      this.rimeCells.push({ bob: rime.create(left, top).setFlipX(cellDice(u, v, 1) < 0.5), frostiness })
    })
    return rime
  }

  /** Each patch at its own point of the melt; only when the frost moved a step. */
  private updateRime(frost: number): void {
    const stepped = Math.round(frost * RIME_STEPS) / RIME_STEPS
    if (stepped === this.rimeShown) return
    this.rime ??= this.layRime()
    if (!this.rime) return
    this.rimeShown = stepped
    this.scene.events.emit(RIME_CHANGE, stepped)
    this.rime.setVisible(stepped > 0)
    for (const { bob, frostiness } of this.rimeCells) {
      const share = rimeShareOf(frostiness, stepped)
      bob.setVisible(share > 0).setAlpha(share)
    }
  }

  get puddlesShown(): number {
    return this.puddles.filter(({ image }) => image.visible).length
  }

  puddleAt(u: number, v: number): boolean {
    return this.puddles.some((puddle) => puddle.u === u && puddle.v === v && puddle.image.visible)
  }

  /** Puddles stand in the same cells every rain: the ones whose own dice are lowest, of a size by another die. */
  private addPuddles(cells: { x: number; y: number; u: number; v: number }[]): void {
    const chosen = [...cells].sort((a, b) => cellDice(a.u, a.v, 2) - cellDice(b.u, b.v, 2)).slice(0, this.part.puddles)
    for (const cell of chosen) {
      const art = PUDDLE_ARTS[Math.floor(cellDice(cell.u, cell.v, 3) * PUDDLE_ARTS.length)]!
      const frames = stripFrameNames(this.scene, art.key)
      if (frames.length === 0) continue
      const image = this.scene.add
        .image(Math.round(cell.x), Math.round(cell.y), art.key, frames[0])
        .setOrigin(...art.origin)
        .setDepth(PUDDLE_DEPTH)
        .setFlipX(cellDice(cell.u, cell.v, 4) < 0.5)
        .setVisible(false)
      this.puddles.push({ image, art, frames, u: cell.u, v: cell.v })
    }
  }

  /**
   * While it rains the puddles fill one by one; after it they dry over PUDDLES.dryMs: full, then the strip's two drying
   * frames, gone.
   */
  private updatePuddles(sinceRainMs: number | undefined): void {
    for (const [n, puddle] of this.puddles.entries()) {
      if (sinceRainMs === undefined || sinceRainMs >= PUDDLES.dryMs) {
        puddle.image.setVisible(false)
        continue
      }
      const dried = sinceRainMs / PUDDLES.dryMs
      // Each puddle has its own share of the drying: the small ones go first.
      const own = Math.min(1, dried * (1 + (n % 3) * 0.25))
      const frame = puddle.frames[Math.min(puddle.frames.length - 2, Math.floor(own * 3))] ?? puddle.frames[0]
      puddle.image.setVisible(own < 1).setFrame(frame!)
    }
  }

  /** Dew glints twinkle on plots in view while the dawn's dew lasts; now and then they move to other plots. */
  private updateDew(share: number, timeMs: number): void {
    if (share <= 0 || this.plots.length === 0) {
      for (const sprite of this.dew) if (sprite.visible) sprite.stop().setVisible(false)
      return
    }
    for (const sprite of this.dew) sprite.setAlpha(DEW.alpha * share)
    if (timeMs - this.lastDewShuffle < DEW_SHUFFLE_MS) return
    this.lastDewShuffle = timeMs
    const view = this.scene.cameras.main.worldView
    const inView = this.plots.filter(({ x, y }) => view.contains(x, y))
    for (const sprite of this.dew) {
      const plot = inView[Math.floor(Math.random() * inView.length)]
      if (!plot) {
        sprite.setVisible(false)
        continue
      }
      sprite.setPosition(Math.round(plot.x), Math.round(plot.y)).setFlipX(Math.random() < 0.5)
      if (!sprite.visible) sprite.setVisible(true).play({ key: EFFECT.dew.key, startFrame: 0 })
    }
  }
}

const cellKey = (u: number, v: number): string => `${u},${v}`

/**
 * The part's cells (by `cellKey`) within FROST.shadeCells of the foot of a piece that casts shade (FROST.shadeOf): its
 * shade keeps the rime longest.
 */
function shadeCellsOf(pieces: readonly Phaser.GameObjects.Image[], { u0, u1 }: GroundPart): Set<string> {
  const cells = new Set<string>()
  const at = vec2()
  for (const piece of pieces) {
    worldToTile(piece.x, piece.y, at)
    const u = Math.floor(at.x)
    const v = Math.floor(at.y)
    if (u < u0 - FROST.shadeCells || u >= u1 + FROST.shadeCells) continue
    const name = pieceNameOf(piece)
    if (!FROST.shadeOf.some((prefix) => name.startsWith(prefix))) continue
    for (let dv = -FROST.shadeCells; dv <= FROST.shadeCells; dv++) {
      for (let du = -FROST.shadeCells; du <= FROST.shadeCells; du++) cells.add(cellKey(u + du, v + dv))
    }
  }
  return cells
}
