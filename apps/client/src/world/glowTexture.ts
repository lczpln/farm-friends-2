import type Phaser from 'phaser'
import { LIGHT_BANDS, LIGHT_DITHER_SHARE, type LightLook } from '../constants/lighting'

/** 4x4 ordered (Bayer) dither thresholds, 0..1: the classic pixel-art way to blend two flat tones. */
const BAYER_4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((step) => (step + 0.5) / 16)
/** How the light falls from the heart to the rim: >1 keeps a brighter heart and a softer edge. */
const FALLOFF_POWER = 1.6

/**
 * The strength (0..1) of a light pool at a pixel `dx, dy` from its heart: flat bands, dithered where two meet, so the
 * pool reads as drawn pixel art rather than a smooth airbrush.
 */
export function glowAt(dx: number, dy: number, radiusX: number, radiusY: number): number {
  const distance = Math.hypot(dx / radiusX, dy / radiusY)
  if (distance >= 1) return 0
  const level = Math.pow(1 - distance, FALLOFF_POWER) * LIGHT_BANDS
  const threshold = BAYER_4[(Math.abs(Math.round(dy)) % 4) * 4 + (Math.abs(Math.round(dx)) % 4)]!
  const band = Math.floor(level + (threshold - 0.5) * LIGHT_DITHER_SHARE + 0.5)
  return Math.min(LIGHT_BANDS, Math.max(0, band)) / LIGHT_BANDS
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
