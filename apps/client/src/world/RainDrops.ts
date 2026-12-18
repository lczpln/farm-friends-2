import Phaser from 'phaser'
import { EFFECT, type EffectArt } from '../constants/effects'
import { RAIN_DROPS, RAIN_SPLASHES } from '../constants/weather'
import { addStripAnimation, stripFrameNames } from '../entities/asepriteSheet'
import type { RainBand } from './weatherLook'

/** Raindrops fall over everything in the world, under the light map (the night darkens them too). */
export const RAIN_DEPTH = 740_000
/** Splashes lie on the ground: over its tiles and the shadows, under anything standing. */
const SPLASH_DEPTH = 1.7

interface Drop {
  sprite: Phaser.GameObjects.Image
  speed: number
  /** Its own length: frames longer (+) or shorter (-) than the band's, so the rain mixes 2-3 lengths. */
  lengthStep: number
}

/** What the rain is doing this frame. */
export interface RainNow {
  /** Drops to show (dropCountOf). */
  count: number
  band: RainBand
  /** Lean of the drops: -1 to 1 of RAIN_DROPS.leanShare (0 straight down, negative toward the west). */
  lean: number
}

/**
 * Slanted drops over the view and small splashes where some land (#304): a fixed pool of sprites in the world, moved
 * each frame; nothing is made after the start. The view is the camera's: a drop that leaves it starts again at its top.
 */
export class RainDrops {
  private readonly drops: Drop[] = []
  private readonly splashes: Phaser.GameObjects.Sprite[] = []
  private readonly straightFrames: string[]
  private readonly windFrames: string[]
  private landed = 0
  private shown = 0

  constructor(private readonly scene: Phaser.Scene) {
    this.straightFrames = stripFrameNames(scene, EFFECT.rainDrop.key)
    this.windFrames = stripFrameNames(scene, EFFECT.rainDropWind.key)
    if (this.straightFrames.length === 0 || this.windFrames.length === 0) return
    for (let n = 0; n < RAIN_DROPS.max; n++) {
      const sprite = this.addImage(EFFECT.rainDrop).setDepth(RAIN_DEPTH).setAlpha(RAIN_DROPS.alpha).setVisible(false)
      this.drops.push({ sprite, speed: 0, lengthStep: 0 })
    }
    if (!addStripAnimation(scene, EFFECT.rainSplash.key)) return
    for (let n = 0; n < RAIN_SPLASHES.pool; n++) {
      const splash = scene.add
        .sprite(0, 0, EFFECT.rainSplash.key)
        .setOrigin(...EFFECT.rainSplash.origin)
        .setDepth(SPLASH_DEPTH)
        .setAlpha(RAIN_SPLASHES.alpha)
        .setVisible(false)
      splash.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => splash.setVisible(false))
      this.splashes.push(splash)
    }
  }

  /** Drops on screen now (scripted checks). */
  get count(): number {
    return this.shown
  }

  update(deltaMs: number, rain: RainNow): void {
    const view = this.scene.cameras.main.worldView
    const count = Math.min(rain.count, this.drops.length)
    const leaning = rain.lean !== 0
    const frames = leaning ? this.windFrames : this.straightFrames
    const bandFrame = RAIN_DROPS.frameByBand[rain.band]
    const drift = rain.lean * RAIN_DROPS.leanShare
    for (const [n, drop] of this.drops.entries()) {
      const { sprite } = drop
      if (n >= count) {
        sprite.setVisible(false)
        continue
      }
      if (!sprite.visible) this.startAtTop(drop, view, drift, true)
      const frame = dropFrame(frames, bandFrame + drop.lengthStep)
      // Only when the look changes: setting a texture every frame for hundreds of drops shows in a storm's frame time.
      if (sprite.frame.name !== frame) {
        sprite.setTexture(leaning ? EFFECT.rainDropWind.key : EFFECT.rainDrop.key, frame)
      }
      if (sprite.flipX !== rain.lean < 0) sprite.setFlipX(rain.lean < 0)
      const fall = (drop.speed * deltaMs) / 1000
      sprite.y += fall
      sprite.x += fall * drift
      // A drop starts above the view, so only one that has left it below or to a side (the camera moved) starts again.
      if (!leftView(sprite, view, drift)) continue
      if (sprite.y > view.bottom) this.land(view)
      this.startAtTop(drop, view, drift, false)
    }
    this.shown = count
  }

  /** Hides every drop (the rain stopped, or the scene sleeps). */
  hide(): void {
    for (const { sprite } of this.drops) sprite.setVisible(false)
    this.shown = 0
  }

  private addImage(art: EffectArt): Phaser.GameObjects.Image {
    return this.scene.add.image(0, 0, art.key, this.straightFrames[1]).setOrigin(...art.origin)
  }

  /**
   * Sends a drop from above the view (`anywhere`: at any height, when the rain first comes). Drops fall through the
   * whole view, so it is evenly full top to bottom; in wind they start that much upwind, so no corner stays dry.
   */
  private startAtTop(drop: Drop, view: Phaser.Geom.Rectangle, drift: number, anywhere: boolean): void {
    const { left, width } = startSpan(view, drift)
    const top = view.y - drop.sprite.height
    drop.lengthStep = RAIN_DROPS.lengthSteps[Math.floor(Math.random() * RAIN_DROPS.lengthSteps.length)] ?? 0
    drop.speed = RAIN_DROPS.fallPx * (1 + (Math.random() * 2 - 1) * RAIN_DROPS.fallVary)
    const y = anywhere ? top + Math.random() * (view.bottom - top) : top
    // A drop born lower has drifted less: start it where its fall line crosses that height.
    const x = left + Math.random() * width + (y - top) * drift
    drop.sprite.setPosition(Math.round(x), Math.round(y)).setVisible(true)
  }

  /** Every few drops that fall through leave a splash somewhere on the ground in view, if one of the pool is free. */
  private land(view: Phaser.Geom.Rectangle): void {
    this.landed += 1
    if (this.landed % RAIN_SPLASHES.perDrops !== 0) return
    const splash = this.splashes.find((one) => !one.visible)
    const x = view.x + Math.random() * view.width
    const y = view.y + Math.random() * view.height
    splash?.setPosition(Math.round(x), Math.round(y)).setVisible(true).play(EFFECT.rainSplash.key)
  }
}

/** A drop's frame: its length clamped to the drawn lengths (frame 0 is the bare head, the strip's last is empty). */
function dropFrame(frames: readonly string[], length: number): string | undefined {
  const [shortest, , longest] = RAIN_DROPS.frameByBand
  return frames[Math.max(shortest, Math.min(longest, length))]
}

/** Where drops start along the top: the view widened upwind by the way a drop drifts while it falls through it. */
function startSpan(view: Phaser.Geom.Rectangle, drift: number): { left: number; width: number } {
  const sideways = drift * (view.height + RAIN_DROPS.startAbovePx)
  const left = view.x - RAIN_DROPS.sidePadPx - Math.max(0, sideways)
  const right = view.right + RAIN_DROPS.sidePadPx - Math.min(0, sideways)
  return { left, width: right - left }
}

/** Gone past the view's bottom, or off the span drops start from (the camera moved); above its top every drop starts. */
function leftView(sprite: Phaser.GameObjects.Image, view: Phaser.Geom.Rectangle, drift: number): boolean {
  const { left, width } = startSpan(view, drift)
  return sprite.y > view.bottom + sprite.height || sprite.x < left - width * 0.5 || sprite.x > left + width * 1.5
}
