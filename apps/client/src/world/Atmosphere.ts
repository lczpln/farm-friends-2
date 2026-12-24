import { TILE_WIDTH } from '@ff2/shared'
import Phaser from 'phaser'
import { ATMOSPHERE_TEXTURE, CLOUD_SHADOW, VIGNETTE } from '../constants/atmosphere'
import { LIGHT_MAP_DEPTH } from '../constants/lighting'
import { cloudAt, cloudPuffs, driftAt, vignetteAt } from './atmosphereShapes'
import { shapeTexture } from './glowTexture'
import { viewOf, WHOLE_MAP_MAX } from './viewWindow'
import type { WorldBounds } from './worldBounds'

/** Just under the light map: multiplied over the world like it, under names, bubbles and the HUD. */
const UNDER_LIGHT_MAP = 1
const MS_PER_SECOND = 1000
const GOLDEN_STEP = 0.618034
const PLASTIC_STEP = 0.754878

/** How many clouds drift over a map: its span (with a cloud's room on every side) over CLOUD_SHADOW.areaPerCloud. */
function cloudCount(bounds: WorldBounds): number {
  const longest = CLOUD_SHADOW.widthTiles.max * TILE_WIDTH
  const span = (bounds.width + longest * 2) * (bounds.height + longest)
  return Math.max(1, Math.round(span / CLOUD_SHADOW.areaPerCloud))
}

/** The repeat of `at`, every `span` px, nearest to `target`. */
const repeatNear = (at: number, span: number, target: number): number => at + Math.round((target - at) / span) * span

interface Cloud {
  sprite: Phaser.GameObjects.Image
  startX: number
  startY: number
  /** How far it has come into the sky (0..1). */
  shown: number
  /** Rows cut off its top (above the ground), as last set. */
  cut: number
}

/**
 * The air over the world (beauty pass step 3): a soft vignette on the screen's edges, stronger at night, and a few
 * cloud shadows sliding over the ground by day. Both are drawn once as banded pixel shapes and multiplied over the
 * world; a frame only moves the clouds and sets two opacities.
 */
export class Atmosphere {
  private readonly vignette: Phaser.GameObjects.Image
  /** What the clouds drift across: the whole map, or on a long one a stretch that repeats all along it. */
  private readonly bounds: WorldBounds
  private readonly repeats: { x: boolean; y: boolean }
  private readonly clouds: Cloud[] = []
  /** How far the clouds have drifted (world px), moved each frame by the wind (setSky). */
  private readonly travel = { x: 0, y: 0 }
  private lastMs: number | undefined
  /** The weather's say (#304): drift velocity (world px/s), share of the clouds shown and their opacity scale. */
  private readonly sky = {
    velocityX: CLOUD_SHADOW.velocity.x as number,
    velocityY: CLOUD_SHADOW.velocity.y as number,
    shown: 1,
    alphaScale: 1,
  }

  /** `shadowTop`: cloud shadows are cut above this y (a screen scene's sky band ends there). */
  constructor(
    private readonly scene: Phaser.Scene,
    ground: WorldBounds,
    private readonly shadowTop = Number.NEGATIVE_INFINITY,
  ) {
    this.bounds = {
      ...ground,
      width: Math.min(ground.width, WHOLE_MAP_MAX.width),
      height: Math.min(ground.height, WHOLE_MAP_MAX.height),
    }
    this.repeats = { x: this.bounds.width < ground.width, y: this.bounds.height < ground.height }
    this.vignette = scene.add
      .image(0, 0, this.drawVignette())
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(LIGHT_MAP_DEPTH - UNDER_LIGHT_MAP)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setTint(VIGNETTE.colour)
    const count = cloudCount(this.bounds)
    for (let n = 0; n < count; n++) this.clouds.push(this.addCloud(n))
    const onResize = () => this.vignette.setTexture(this.drawVignette())
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, onResize))
  }

  /**
   * The weather over the map (#304): clouds drift at (velocityX, velocityY) world px a second, `shown` is the share of
   * them in the sky (0..1) and `alphaScale` how dark their shadows are against the calm look.
   */
  setSky(velocityX: number, velocityY: number, shown: number, alphaScale: number): void {
    this.sky.velocityX = velocityX
    this.sky.velocityY = velocityY
    this.sky.shown = shown
    this.sky.alphaScale = alphaScale
  }

  /** Once a frame: `night` is how far the night lights are up (0 by day, 1 at full night). */
  update(night: number, indoors = false): void {
    this.vignette.setAlpha(VIGNETTE.dayStrength + (VIGNETTE.nightStrength - VIGNETTE.dayStrength) * night)
    const day = 1 - night
    const ms = this.scene.time.now
    const seconds = this.lastMs === undefined ? 0 : (ms - this.lastMs) / MS_PER_SECOND
    const fade = this.lastMs === undefined ? 1 : seconds / CLOUD_SHADOW.fadeS
    this.lastMs = ms
    this.travel.x += this.sky.velocityX * seconds
    this.travel.y += this.sky.velocityY * seconds
    const shownCount = Math.round(this.clouds.length * this.sky.shown)
    const { x, y, width, height } = this.bounds
    const view = viewOf(this.scene.cameras.main)
    for (const [n, cloud] of this.clouds.entries()) {
      cloud.shown = Phaser.Math.Clamp(cloud.shown + (n < shownCount ? fade : -fade), 0, 1)
      const visible = !indoors && day > 0 && cloud.shown > 0
      cloud.sprite
        .setVisible(visible)
        .setAlpha(Math.min(1, CLOUD_SHADOW.alpha * day * this.sky.alphaScale) * cloud.shown)
      if (!visible) continue
      // Whole pixels, so the shadow's dither never shimmers as it slides.
      const spanX = width + cloud.sprite.width * 2
      const spanY = height + cloud.sprite.height * 2
      const cloudX = driftAt(cloud.startX, 1, this.travel.x, x - cloud.sprite.width, spanX)
      const cloudY = driftAt(cloud.startY, 1, this.travel.y, y - cloud.sprite.height, spanY)
      cloud.sprite.setPosition(
        Math.round(this.repeats.x ? repeatNear(cloudX, spanX, view.x + view.width / 2) : cloudX),
        Math.round(this.repeats.y ? repeatNear(cloudY, spanY, view.y + view.height / 2) : cloudY),
      )
      this.cutAboveGround(cloud)
    }
  }

  /** A shadow lies on the ground only: the part above `shadowTop` (a screen scene's sky) is cut off. */
  private cutAboveGround(cloud: Cloud): void {
    const { sprite } = cloud
    const cut = Phaser.Math.Clamp(this.shadowTop - (sprite.y - sprite.height / 2), 0, sprite.height)
    if (cut === cloud.cut) return
    cloud.cut = cut
    sprite.setCrop(0, cut, sprite.width, sprite.height - cut)
  }

  private drawVignette(): string {
    const { width, height } = this.scene.scale
    return shapeTexture(this.scene, ATMOSPHERE_TEXTURE.vignette, width, height, (px, py) =>
      vignetteAt(px, py, width, height, VIGNETTE.clearShare, VIGNETTE.bands),
    )
  }

  private addCloud(n: number): Cloud {
    const seed = (n * GOLDEN_STEP + 0.1) % 1
    const { min, max } = CLOUD_SHADOW.widthTiles
    const width = Math.round((min + (max - min) * seed) * TILE_WIDTH)
    const height = Math.round(width / 2)
    const puffs = cloudPuffs(width, seed)
    const key = `${ATMOSPHERE_TEXTURE.clouds}-${n}`
    shapeTexture(this.scene, key, width, height, (px, py) =>
      cloudAt(px - width / 2, py - height / 2, puffs, CLOUD_SHADOW.bands),
    )
    const sprite = this.scene.add
      .image(0, 0, key)
      .setDepth(LIGHT_MAP_DEPTH - UNDER_LIGHT_MAP)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setTint(CLOUD_SHADOW.colour)
    const { x, y, width: spanX, height: spanY } = this.bounds
    return {
      sprite,
      // Two low-discrepancy sequences, so the clouds spread over the span instead of bunching.
      startX: x + spanX * ((n * GOLDEN_STEP) % 1),
      startY: y + spanY * ((n * PLASTIC_STEP + 0.3) % 1),
      shown: 0,
      cut: 0,
    }
  }
}
