import { GROUND_TERRAIN, vec2, worldToTile, type Ground } from '@ff2/shared'
import Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { RAIN_DROPS, RAIN_LAYERS, RAIN_SPLASHES } from '../constants/weather'
import { addStripAnimation, stripFrameNames } from '../entities/asepriteSheet'
import { readView, worldAt, wrapShare, type RainView } from './rainField'
import type { RainBand } from './weatherLook'

/** Raindrops fall over everything in the world, under the light map (the night darkens them too). */
export const RAIN_DEPTH = 740_000
/** Splashes lie on the ground: over its tiles and the shadows, under anything standing. */
const SPLASH_DEPTH = 1.7

type RainLayer = (typeof RAIN_LAYERS)[number]

interface Drop {
  sprite: Phaser.GameObjects.Image
  layer: RainLayer
  /** Its place in the box around the view, as shares of it (rainField). */
  x: number
  y: number
  speed: number
  /** Its own length: frames longer (+) or shorter (-) than the band's, so the rain mixes 2-3 lengths. */
  lengthStep: number
  /** World px left to fall before it lands; Infinity for the near drops, which fall past the view. */
  toGround: number
  ageMs: number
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
 * Slanted drops over the view and small splashes where they land (#304): a fixed pool of sprites in the world, moved
 * each frame; nothing is made after the start. The drops fill a box around the camera's view and wrap round it
 * (rainField), so a fast drag never uncovers a part without rain. Far drops are short, faint and land; near ones are
 * long, quick and fall past the view (RAIN_LAYERS).
 */
export class RainDrops {
  private readonly drops: Drop[] = []
  private readonly splashes: Phaser.GameObjects.Sprite[] = []
  private readonly straightFrames: string[]
  private readonly windFrames: string[]
  private readonly view: RainView = { x: 0, y: 0, width: 0, height: 0 }
  private readonly landing = vec2()
  private nextSplash = 0
  private landed = 0
  private shown = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly ground: Ground,
  ) {
    this.straightFrames = stripFrameNames(scene, EFFECT.rainDrop.key)
    this.windFrames = stripFrameNames(scene, EFFECT.rainDropWind.key)
    if (this.straightFrames.length === 0 || this.windFrames.length === 0) return
    readView(this.view, scene.cameras.main)
    for (let n = 0; n < RAIN_DROPS.max; n++) this.drops.push(this.makeDrop(RAIN_LAYERS[n % RAIN_LAYERS.length]!))
    if (!addStripAnimation(scene, EFFECT.rainSplash.key)) return
    for (let n = 0; n < RAIN_SPLASHES.pool; n++) this.splashes.push(this.makeSplash())
  }

  /** Drops on screen now (scripted checks). */
  get count(): number {
    return this.shown
  }

  update(deltaMs: number, rain: RainNow): void {
    const { view } = this
    const lastX = view.x
    const lastY = view.y
    readView(view, this.scene.cameras.main)
    const width = view.width + RAIN_DROPS.marginPx * 2
    const height = view.height + RAIN_DROPS.marginPx * 2
    // The view moved over the rain: in shares of the box, every drop moved the other way.
    const pannedX = (view.x - lastX) / width
    const pannedY = (view.y - lastY) / height
    const count = Math.min(rain.count, this.drops.length)
    const drift = rain.lean * RAIN_DROPS.leanShare
    for (let n = 0; n < this.drops.length; n++) {
      const drop = this.drops[n]!
      const { sprite } = drop
      if (n >= count) {
        if (sprite.visible) sprite.setVisible(false)
        continue
      }
      if (!sprite.visible) this.startFalling(drop)
      const fall = (drop.speed * deltaMs) / 1000
      drop.ageMs += deltaMs
      drop.toGround -= fall
      if (drop.toGround <= 0) {
        this.splashAt(worldAt(drop.x, view.x, width), worldAt(drop.y, view.y, height))
        this.startFalling(drop)
      }
      drop.x = wrapShare(drop.x + (fall * drift) / width - pannedX)
      drop.y = wrapShare(drop.y + fall / height - pannedY)
      this.dress(drop, rain)
      sprite.setPosition(Math.round(worldAt(drop.x, view.x, width)), Math.round(worldAt(drop.y, view.y, height)))
    }
    this.shown = count
  }

  private makeDrop(layer: RainLayer): Drop {
    const { rainDrop } = EFFECT
    const sprite = this.scene.add
      .image(0, 0, rainDrop.key, this.straightFrames[1])
      .setOrigin(...rainDrop.origin)
      .setDepth(RAIN_DEPTH)
      .setVisible(false)
    return { sprite, layer, x: 0, y: 0, speed: 0, lengthStep: 0, toGround: 0, ageMs: 0 }
  }

  private makeSplash(): Phaser.GameObjects.Sprite {
    const splash = this.scene.add
      .sprite(0, 0, EFFECT.rainSplash.key)
      .setOrigin(...EFFECT.rainSplash.origin)
      .setDepth(SPLASH_DEPTH)
      .setAlpha(RAIN_SPLASHES.alpha)
      .setVisible(false)
    splash.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => splash.setVisible(false))
    return splash
  }

  /** A drop comes in anywhere over the view, fading in, already on its way down. */
  private startFalling(drop: Drop): void {
    const { layer } = drop
    drop.x = Math.random()
    drop.y = Math.random()
    drop.speed = RAIN_DROPS.fallPx * layer.speed * (1 + (Math.random() * 2 - 1) * RAIN_DROPS.fallVary)
    drop.lengthStep = RAIN_DROPS.lengthSteps[Math.floor(Math.random() * RAIN_DROPS.lengthSteps.length)] ?? 0
    drop.toGround = layer.lands ? RAIN_DROPS.landAfterPx * (0.5 + Math.random()) : Infinity
    drop.ageMs = 0
    drop.sprite.setVisible(true)
  }

  /** The drop's frame, slant and opacity now. */
  private dress(drop: Drop, rain: RainNow): void {
    const { sprite, layer } = drop
    const leaning = rain.lean !== 0
    const frames = leaning ? this.windFrames : this.straightFrames
    const frame = dropFrame(frames, RAIN_DROPS.frameByBand[rain.band] + layer.lengthStep + drop.lengthStep)
    const key = leaning ? EFFECT.rainDropWind.key : EFFECT.rainDrop.key
    // Only when the look changes: setting a texture every frame for hundreds of drops shows in a storm's frame time.
    if (sprite.frame.name !== frame || sprite.texture.key !== key) sprite.setTexture(key, frame)
    if (sprite.flipX !== rain.lean < 0) sprite.setFlipX(rain.lean < 0)
    sprite.setAlpha(layer.alpha * Math.min(1, drop.ageMs / RAIN_DROPS.fadeInMs))
  }

  /**
   * One landing in `perDrops` splashes on the ground, taking the pool in turn; past the map there is none to hit. Not
   * on water: it draws its own rings (PaintedWater) and keeps clear round a float, so a splash never looks like a bite.
   */
  private splashAt(x: number, y: number): void {
    this.landed += 1
    if (this.landed % RAIN_SPLASHES.perDrops !== 0) return
    const { x: u, y: v } = worldToTile(x, y, this.landing)
    const cellU = Math.floor(u)
    const cellV = Math.floor(v)
    if (!this.ground.contains(cellU, cellV) || this.ground.touches(cellU, cellV, GROUND_TERRAIN.water)) return
    const splash = this.splashes[this.nextSplash]
    if (!splash || splash.visible) return
    this.nextSplash = (this.nextSplash + 1) % this.splashes.length
    splash.setPosition(Math.round(x), Math.round(y)).setVisible(true).play(EFFECT.rainSplash.key)
  }
}

/** A drop's frame: its length clamped to the drawn lengths (frame 0 is the bare head, the strip's last is empty). */
function dropFrame(frames: readonly string[], length: number): string | undefined {
  const [shortest, , longest] = RAIN_DROPS.frameByBand
  return frames[Math.max(shortest, Math.min(longest, length))]
}
