import { GROUND_TERRAIN, tileToWorld, vec2, type Ground } from '@ff2/shared'
import type Phaser from 'phaser'
import { EFFECT, type EffectArt } from '../constants/effects'
import { DEW, FROST, PUDDLES, RIME_CHANGE } from '../constants/weather'
import { addStripAnimation, LOOP_FOREVER, stripFrameNames } from '../entities/asepriteSheet'
import { cellDice, frostPatchAt, rimeShareOf } from './weatherLook'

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

/** What lies on the ground this frame (shares 0..1, and the puddles' age). */
export interface GroundWeatherNow {
  frost: number
  dew: number
  /** How long ago the last puddle-making rain was seen (ms); 0 while it rains; undefined: none seen. */
  sinceRainMs: number | undefined
}

/**
 * What the weather leaves on the ground (#304): rime over plots and in patches on the grass on a frost morning (thickest in the shade
 * at the foot of trees and fences, melting there last), puddles on paths
 * and bare soil after rain fading over two hours, dew glinting on the plots at dawn. Built once (a blitter for the
 * rime, a few pooled images and sprites); a frame only sets opacities and frames.
 */
export class WeatherGround {
  private readonly rime: Phaser.GameObjects.Blitter | undefined
  private readonly puddles: Puddle[] = []
  private readonly dew: Phaser.GameObjects.Sprite[] = []
  private readonly rimeCells: RimeCell[] = []
  private rimeShown = Number.NaN
  private readonly plots: { x: number; y: number }[] = []
  private lastDewShuffle = Number.NEGATIVE_INFINITY

  /** `shade`: the cells (key `u,v`) at the foot of standing pieces, where rime lies thickest. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly ground: Ground,
    shade: ReadonlySet<string>,
  ) {
    const at = vec2()
    const rimeFrame = stripFrameNames(scene, EFFECT.rime.key)[0]
    const rimeSize = rimeFrame ? scene.textures.getFrame(EFFECT.rime.key, rimeFrame) : undefined
    if (rimeFrame)
      this.rime = scene.add.blitter(0, 0, EFFECT.rime.key, rimeFrame).setDepth(RIME_DEPTH).setVisible(false)
    const puddleCells: { x: number; y: number; u: number; v: number }[] = []
    for (let v = 0; v < ground.height; v++) {
      for (let u = 0; u < ground.width; u++) {
        const terrain = ground.terrainOf(u, v)
        if (terrain === GROUND_TERRAIN.water) continue
        tileToWorld(u + CELL_CENTRE, v + CELL_CENTRE, at)
        const plot = terrain === GROUND_TERRAIN.tilled
        const frostiness = plot ? 1 : frostPatchAt(u, v) + (shade.has(`${u},${v}`) ? FROST.shadeBonus : 0)
        if (this.rime && rimeSize && (terrain === GROUND_TERRAIN.grass || plot) && frostiness >= FROST.patchFrom) {
          const left = Math.round(at.x - EFFECT.rime.origin[0] * rimeSize.width)
          const top = Math.round(at.y - EFFECT.rime.origin[1] * rimeSize.height)
          const bob = this.rime.create(left, top).setFlipX(cellDice(u, v, 1) < 0.5)
          this.rimeCells.push({ bob, frostiness })
        }
        if (plot) this.plots.push({ x: at.x, y: at.y })
        if (terrain === GROUND_TERRAIN.path) puddleCells.push({ x: at.x, y: at.y, u, v })
      }
    }
    this.addPuddles(puddleCells)
    if (addStripAnimation(scene, EFFECT.dew.key, LOOP_FOREVER)) {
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
  }

  update(now: GroundWeatherNow, timeMs: number): void {
    this.updateRime(now.frost)
    this.updatePuddles(now.sinceRainMs)
    this.updateDew(now.dew, timeMs)
  }

  /** Each patch at its own point of the melt; only when the frost moved a step. */
  private updateRime(frost: number): void {
    const stepped = Math.round(frost * RIME_STEPS) / RIME_STEPS
    if (!this.rime || stepped === this.rimeShown) return
    this.rimeShown = stepped
    this.scene.events.emit(RIME_CHANGE, stepped)
    this.rime.setVisible(stepped > 0).setAlpha(FROST.alpha)
    for (const { bob, frostiness } of this.rimeCells) {
      const share = rimeShareOf(frostiness, stepped)
      bob.setVisible(share > 0).setAlpha(share)
    }
  }

  /** Shown puddles (scripted checks). */
  get puddlesShown(): number {
    return this.puddles.filter(({ image }) => image.visible).length
  }

  /** Whether a puddle shows on cell (u, v). */
  puddleAt(u: number, v: number): boolean {
    return this.puddles.some((puddle) => puddle.u === u && puddle.v === v && puddle.image.visible)
  }

  /** Puddles stand in the same cells every rain: the ones whose own dice are lowest, of a size by another die. */
  private addPuddles(cells: { x: number; y: number; u: number; v: number }[]): void {
    const chosen = [...cells].sort((a, b) => cellDice(a.u, a.v, 2) - cellDice(b.u, b.v, 2)).slice(0, PUDDLES.max)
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
