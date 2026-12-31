import type Phaser from 'phaser'
import { LIGHT_BANDS, LIGHT_DITHER_SHARE, type LightLook } from '../constants/lighting'
import { bandedShare } from './banding'

/** How the light falls from the heart to the rim: >1 keeps a brighter heart and a softer edge. */
const FALLOFF_POWER = 1.6

/**
 * The strength (0..1) of a light pool at a pixel `dx, dy` from its heart: flat bands, dithered where two meet, so the
 * pool reads as drawn pixel art rather than a smooth airbrush.
 */
export function glowAt(dx: number, dy: number, radiusX: number, radiusY: number): number {
  const distance = Math.hypot(dx / radiusX, dy / radiusY)
  if (distance >= 1) return 0
  return bandedShare(Math.pow(1 - distance, FALLOFF_POWER), dx, dy, LIGHT_BANDS, LIGHT_DITHER_SHARE)
}

/** Space between two pools in the atlas, so sampling one never bleeds into the next. */
const ATLAS_GAP_PX = 2

/**
 * Every light look's pool, drawn once into one white texture (one frame per look, named by its kind) so a frame's
 * lights batch into a single draw: its alpha is the light's strength, and the light map tints it with the light's
 * colour. Returns the texture key.
 */
export function glowAtlas(scene: Phaser.Scene, key: string, looks: Readonly<Record<string, LightLook>>): string {
  if (scene.textures.exists(key)) return key
  const entries = Object.entries(looks)
  const width = entries.reduce((sum, [, look]) => sum + look.radiusX * 2 + ATLAS_GAP_PX, 0)
  const height = Math.max(...entries.map(([, look]) => look.radiusY * 2))
  const canvas = scene.textures.createCanvas(key, width, height)!
  const pixels = canvas.context.createImageData(width, height)
  let left = 0
  for (const [name, { radiusX, radiusY }] of entries) {
    for (let y = 0; y < radiusY * 2; y++) {
      for (let x = 0; x < radiusX * 2; x++) {
        const at = (y * width + left + x) * 4
        pixels.data.fill(255, at, at + 3)
        pixels.data[at + 3] = Math.round(glowAt(x + 0.5 - radiusX, y + 0.5 - radiusY, radiusX, radiusY) * 255)
      }
    }
    canvas.add(name, 0, left, 0, radiusX * 2, radiusY * 2)
    left += radiusX * 2 + ATLAS_GAP_PX
  }
  canvas.context.putImageData(pixels, 0, 0)
  canvas.refresh()
  return key
}

/**
 * A white texture (or a frame added to one) whose alpha is `shareAt(x, y)` (0..1) over a `width` x `height` box: the
 * vignette and the cloud shadows are drawn this way once, then tinted and multiplied over the world. The key and the size
 * say the whole shape, so one already drawn is used again: another map on show may be wearing it (`mapViewer`).
 */
export function shapeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  shareAt: (x: number, y: number) => number,
): string {
  if (scene.textures.exists(key)) {
    const drawn = scene.textures.get(key).source[0]
    if (drawn?.width === width && drawn.height === height) return key
    scene.textures.remove(key)
  }
  const canvas = scene.textures.createCanvas(key, width, height)!
  const pixels = canvas.context.createImageData(width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4
      pixels.data.fill(255, at, at + 3)
      pixels.data[at + 3] = Math.round(shareAt(x, y) * 255)
    }
  }
  canvas.context.putImageData(pixels, 0, 0)
  canvas.refresh()
  return key
}
