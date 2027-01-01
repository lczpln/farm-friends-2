import { GROUND_TERRAIN, vec2, worldToTile } from '@ff2/shared'
import Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { RAIN_DROPS, RAIN_LAYERS, RAIN_SPLASHES } from '../constants/weather'
import { addStripAnimation, stripFrameNames } from '../entities/asepriteSheet'
import { graphics } from '../graphics/Graphics'
import type { LaidGround } from './GroundLayer'
import { readView, ringOnGround, worldAt, wrapShare, type RainView } from './rainField'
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
  /** The rain's band and lean as it began to fall: a turning wind slants the drops one by one, never all at once. */
  band: RainBand
  lean: number
  /** World px left to fall before it lands; Infinity for the near drops, which fall past the view. */
  toGround: number
  ageMs: number
  /** Its own die: it is seen where the rain's share is over it (RainNow.shareAt). */
  die: number
}

/** What the rain is doing this frame. */
export interface RainNow {
  /** Drops to show (dropCountOf). */
  count: number
  band: RainBand
  /** Lean of the drops: -1 to 1 of RAIN_DROPS.leanShare (0 straight down, negative toward the west). */
  lean: number
  /** The share (0..1) of the drops that fall on a point of the ground (world px), where it does not rain the same all over the view. */
  shareAt?: ((x: number, y: number) => number) | undefined
}

/**
 * Slanted drops over the view and small splashes where they land (#304): as many sprites in the world as drops fall,
 * moved each frame, and none under a dry sky. The drops fill a box around the camera's view and wrap round it
 * (rainField), so a fast drag never uncovers a part without rain. Far drops are short, faint and land; near ones are
 * long, quick and fall past the view (RAIN_LAYERS).
 */
export class RainDrops {
  private readonly drops: Drop[] = []
  /** Made as the first drops land. */
  private readonly splashes: Phaser.GameObjects.Sprite[] = []
  private readonly canSplash: boolean
  private readonly straightFrames: string[]
  private readonly windFrames: string[]
  private readonly view: RainView = { x: 0, y: 0, width: 0, height: 0 }
  private readonly landing = vec2()
  private nextSplash = 0
  private landed = 0
  private shown = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly laid: LaidGround,
  ) {
    this.straightFrames = stripFrameNames(scene, EFFECT.rainDrop.key)
    this.windFrames = stripFrameNames(scene, EFFECT.rainDropWind.key)
    this.canSplash = addStripAnimation(scene, EFFECT.rainSplash.key) !== undefined
    readView(this.view, scene.cameras.main)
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
    const count = this.fit(rain)
    this.shown = 0
    for (let n = this.drops.length - 1; n >= 0; n--) {
      const drop = this.drops[n]!
      const { sprite } = drop
      const fall = (drop.speed * deltaMs) / 1000
      drop.ageMs += deltaMs
      drop.toGround -= fall
      if (drop.toGround <= 0) {
        if (sprite.visible) this.splashAt(worldAt(drop.x, view.x, width), worldAt(drop.y, view.y, height))
        if (n >= count) {
          this.remove(n)
          continue
        }
        this.startFalling(drop, rain)
      }
      drop.x = wrapShare(drop.x + (fall * drop.lean * RAIN_DROPS.leanShare) / width - pannedX)
      drop.y += fall / height
      // Past the foot of the view: a near drop comes in again over its top.
      if (drop.y >= 1) {
        if (n >= count) {
          this.remove(n)
          continue
        }
        followRain(drop, rain)
      }
      drop.y = wrapShare(drop.y - pannedY)
      const x = worldAt(drop.x, view.x, width)
      const y = worldAt(drop.y, view.y, height)
      const seen = !rain.shareAt || drop.die < rain.shareAt(x, y + Math.min(drop.toGround, RAIN_DROPS.landAfterPx))
      if (seen !== sprite.visible) {
        sprite.setVisible(seen)
        drop.ageMs = 0
      }
      if (!seen) continue
      this.dress(drop)
      sprite.setPosition(Math.round(x), Math.round(y))
      this.shown += 1
    }
  }

  /**
   * As many drops as the device shows of this rain: idle ones would weigh on every frame of a dry day. Where there are
   * more, those past the count that it returns fall to their end and go.
   */
  private fit(rain: RainNow): number {
    if (this.straightFrames.length === 0 || this.windFrames.length === 0) return 0
    const count = Math.round(rain.count * graphics.look.rain)
    while (this.drops.length < count) {
      const drop = this.makeDrop(RAIN_LAYERS[this.drops.length % RAIN_LAYERS.length]!)
      this.startFalling(drop, rain)
      this.drops.push(drop)
    }
    return count
  }

  private remove(n: number): void {
    this.drops.splice(n, 1)[0]!.sprite.destroy()
  }

  private makeDrop(layer: RainLayer): Drop {
    const { rainDrop } = EFFECT
    const sprite = this.scene.add
      .image(0, 0, rainDrop.key, this.straightFrames[1])
      .setOrigin(...rainDrop.origin)
      .setDepth(RAIN_DEPTH)
      .setVisible(false)
    return {
      sprite,
      layer,
      x: 0,
      y: 0,
      speed: 0,
      lengthStep: 0,
      band: 0,
      lean: 0,
      toGround: 0,
      ageMs: 0,
      die: Math.random(),
    }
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
  private startFalling(drop: Drop, rain: RainNow): void {
    const { layer } = drop
    followRain(drop, rain)
    drop.x = Math.random()
    drop.y = Math.random()
    drop.speed = RAIN_DROPS.fallPx * layer.speed * (1 + (Math.random() * 2 - 1) * RAIN_DROPS.fallVary)
    drop.lengthStep = RAIN_DROPS.lengthSteps[Math.floor(Math.random() * RAIN_DROPS.lengthSteps.length)] ?? 0
    drop.toGround = layer.lands ? RAIN_DROPS.landAfterPx * (0.5 + Math.random()) : Infinity
    drop.ageMs = 0
  }

  /** The drop's frame, slant and opacity now. */
  private dress(drop: Drop): void {
    const { sprite, layer, band, lean } = drop
    const leaning = lean !== 0
    const frames = leaning ? this.windFrames : this.straightFrames
    const frame = dropFrame(frames, RAIN_DROPS.frameByBand[band] + layer.lengthStep + drop.lengthStep)
    const key = leaning ? EFFECT.rainDropWind.key : EFFECT.rainDrop.key
    // Only when the look changes: setting a texture every frame for hundreds of drops shows in a storm's frame time.
    if (sprite.frame.name !== frame || sprite.texture.key !== key) sprite.setTexture(key, frame)
    if (sprite.flipX !== lean < 0) sprite.setFlipX(lean < 0)
    sprite.setAlpha(layer.alpha * Math.min(1, drop.ageMs / RAIN_DROPS.fadeInMs))
  }

  private readonly isLaid = (u: number, v: number): boolean => this.laid.isLaid(u, v)

  /**
   * One landing in `perDrops` splashes on the ground, taking the pool in turn; never over the map's edge. Not
   * on water: it draws its own rings (PaintedWater) and keeps clear round a float, so a splash never looks like a bite.
   */
  private splashAt(x: number, y: number): void {
    this.landed += 1
    if (this.landed % RAIN_SPLASHES.perDrops !== 0) return
    const { x: u, y: v } = worldToTile(x, y, this.landing)
    const cellU = Math.floor(u)
    const cellV = Math.floor(v)
    if (this.laid.ground.touches(cellU, cellV, GROUND_TERRAIN.water)) return
    if (!this.canSplash) return
    const splash = (this.splashes[this.nextSplash] ??= this.makeSplash())
    if (splash.visible) return
    // The ring's middle is the frame's origin: as far to its sides as the frame goes, as far up as down.
    const halfHeight = splash.height - splash.displayOriginY
    if (!ringOnGround(x, y, splash.displayOriginX, halfHeight, this.isLaid)) return
    this.nextSplash = (this.nextSplash + 1) % Math.round(RAIN_SPLASHES.pool * graphics.look.rain)
    splash.setPosition(Math.round(x), Math.round(y)).setVisible(true).play(EFFECT.rainSplash.key)
  }
}

function followRain(drop: Drop, { band, lean }: RainNow): void {
  drop.band = band
  drop.lean = lean
}

/** A drop's frame: its length clamped to the drawn lengths (frame 0 is the bare head, the strip's last is empty). */
function dropFrame(frames: readonly string[], length: number): string | undefined {
  const [shortest, , longest] = RAIN_DROPS.frameByBand
  return frames[Math.max(shortest, Math.min(longest, length))]
}
