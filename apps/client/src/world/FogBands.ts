import type Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { FOG } from '../constants/weather'
import { addStripAnimation, LOOP_FOREVER } from '../entities/asepriteSheet'
import { driftAt } from './atmosphereShapes'
import { fogEdgeShare } from './weatherLook'
import type { WorldBounds } from './worldBounds'

/** Over everything in the world, under the drops and the light map (the night darkens it too). */
const FOG_DEPTH = 730_000
const GOLDEN_STEP = 0.618034
const PLASTIC_STEP = 0.754878

interface Band {
  sprite: Phaser.GameObjects.Sprite
  startX: number
  startY: number
}

/**
 * Fog at dawn (#304): a few soft bands of the neblina strip lying low over the map, drifting with the wind, faded in
 * and out by the weather. Built once; hidden (and stopped) while there is no fog.
 */
export class FogBands {
  private readonly bands: Band[] = []
  private readonly haze: Phaser.GameObjects.Rectangle
  private readonly travel = { x: 0, y: 0 }
  private playing = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bounds: WorldBounds,
  ) {
    this.haze = scene.add
      .rectangle(0, 0, 1, 1, FOG.hazeColour)
      .setOrigin(0, 0)
      .setDepth(FOG_DEPTH - 1)
      .setVisible(false)
    if (!addStripAnimation(scene, EFFECT.fog.key, LOOP_FOREVER)) return
    const { x, y, width, height } = bounds
    const count = Math.min(FOG.maxBands, Math.max(1, Math.round((width * height) / FOG.areaPerBand)))
    for (let n = 0; n < count; n++) {
      const sprite = scene.add
        .sprite(0, 0, EFFECT.fog.key)
        .setOrigin(...EFFECT.fog.origin)
        .setDepth(FOG_DEPTH)
      sprite.setVisible(false).setFlipX(n % 2 === 1)
      // Spread over the map like the cloud shadows (low-discrepancy), so the bands never bunch.
      this.bands.push({
        sprite,
        startX: x + width * ((n * GOLDEN_STEP) % 1),
        startY: y + height * ((n * PLASTIC_STEP + 0.2) % 1),
      })
    }
  }

  /** `share` 0..1 of the fog; `driftX`/`driftY` world px per second. */
  update(share: number, driftX: number, driftY: number, deltaMs: number): void {
    const on = share > 0
    const view = this.scene.cameras.main.worldView
    this.haze
      .setVisible(on)
      .setPosition(view.x, view.y)
      .setSize(view.width, view.height)
      .setAlpha(FOG.hazeAlpha * share)
    if (on !== this.playing) {
      this.playing = on
      for (const [n, { sprite }] of this.bands.entries()) {
        if (on) sprite.setVisible(true).play({ key: EFFECT.fog.key, startFrame: n })
        else sprite.stop().setVisible(false)
      }
    }
    if (!on) return
    this.travel.x += (driftX * deltaMs) / 1000
    this.travel.y += (driftY * deltaMs) / 1000
    const { x, y, width, height } = this.bounds
    for (const band of this.bands) {
      const { sprite } = band
      sprite.setPosition(
        Math.round(driftAt(band.startX, 1, this.travel.x, x - sprite.width, width + sprite.width * 2)),
        Math.round(driftAt(band.startY, 1, this.travel.y, y, height)),
      )
      sprite.setAlpha(FOG.alpha * share * fogEdgeShare(sprite.x, sprite.y, view))
    }
  }
}
