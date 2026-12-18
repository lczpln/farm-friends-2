import type Phaser from 'phaser'
import { EFFECT } from '../constants/effects'
import { FOG } from '../constants/weather'
import { addStripAnimation, LOOP_FOREVER } from '../entities/asepriteSheet'
import { driftAt } from './atmosphereShapes'
import { fogEdgeShare } from './weatherLook'

/** Over everything in the world, under the drops and the light map (the night darkens it too). */
const FOG_DEPTH = 730_000
const GOLDEN_STEP = 0.618034

interface Band {
  sprite: Phaser.GameObjects.Sprite
  /** Its place in the tiling round the view (world px, before the wind's travel). */
  startX: number
  startY: number
}

/**
 * Fog at dawn (#304): a few wide soft bands of the neblina strip lying over the view, drifting slowly with the wind,
 * thinner over the view's middle (critic r1), faded in and out by the weather. The bands tile the world with the
 * view's size as their period, so they stay put on the ground while the camera pans and the view is never empty.
 * Built once; hidden (and stopped) while there is no fog.
 */
export class FogBands {
  private readonly bands: Band[] = []
  private readonly haze: Phaser.GameObjects.Rectangle
  private readonly travel = { x: 0, y: 0 }
  private playing = false

  constructor(private readonly scene: Phaser.Scene) {
    this.haze = scene.add
      .rectangle(0, 0, 1, 1, FOG.hazeColour)
      .setOrigin(0, 0)
      .setDepth(FOG_DEPTH - 1)
      .setVisible(false)
    if (!addStripAnimation(scene, EFFECT.fog.key, LOOP_FOREVER)) return
    for (let n = 0; n < FOG.bandsInView; n++) {
      const sprite = scene.add
        .sprite(0, 0, EFFECT.fog.key)
        .setOrigin(...EFFECT.fog.origin)
        .setDepth(FOG_DEPTH)
      sprite.setVisible(false).setFlipX(n % 2 === 1)
      // Rows down the view, each shifted along by the golden step so the bands never line up.
      this.bands.push({ sprite, startX: (n * GOLDEN_STEP) % 1, startY: (n + 0.5) / FOG.bandsInView })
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
        const frames = sprite.anims.animationManager.get(EFFECT.fog.key)?.frames.length ?? 1
        if (on) sprite.setVisible(true).play({ key: EFFECT.fog.key, startFrame: (n * 5) % frames })
        else sprite.stop().setVisible(false)
      }
    }
    if (!on) return
    this.travel.x += (driftX * deltaMs) / 1000
    this.travel.y += (driftY * deltaMs) / 1000
    for (const band of this.bands) {
      const { sprite } = band
      const spanX = view.width + sprite.width
      const spanY = view.height + sprite.height
      sprite.setPosition(
        Math.round(driftAt(band.startX * spanX, 1, this.travel.x, view.x - sprite.width / 2, spanX)),
        Math.round(driftAt(band.startY * spanY, 1, this.travel.y, view.y - sprite.height / 2, spanY)),
      )
      sprite.setAlpha(FOG.alpha * share * fogEdgeShare(sprite.x, sprite.y, view))
    }
  }
}
