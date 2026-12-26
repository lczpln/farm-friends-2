import type Phaser from 'phaser'
import { iconPicture } from '../ui/icons'

/** Channels of a pixel (RGBA). */
const RGBA = 4
const OPAQUE = 128

/**
 * An icon at 1/`by` of its size with whole pixels, to stand in the world among pixels of the same size: each block of
 * the icon gives one pixel, its most common colour, and none where less than half of the block is drawn.
 */
export function shrinkPixels(source: Uint8ClampedArray, side: number, by: number): Uint8ClampedArray {
  const small = side / by
  const out = new Uint8ClampedArray(small * small * RGBA)
  for (let y = 0; y < small; y++) {
    for (let x = 0; x < small; x++) {
      const colour = commonColour(source, side, x * by, y * by, by)
      if (colour !== undefined) out.set([...source.subarray(colour, colour + RGBA - 1), 255], (y * small + x) * RGBA)
    }
  }
  return out
}

/** Where in `source` the colour of a block is, or undefined for a block that is mostly empty. */
function commonColour(source: Uint8ClampedArray, side: number, x0: number, y0: number, by: number): number | undefined {
  const seen: { at: number; key: number; light: number; count: number }[] = []
  let drawn = 0
  for (let y = y0; y < y0 + by; y++) {
    for (let x = x0; x < x0 + by; x++) {
      const at = (y * side + x) * RGBA
      if (source[at + 3]! < OPAQUE) continue
      drawn++
      const [r, g, b] = [source[at]!, source[at + 1]!, source[at + 2]!]
      const key = (r << 16) | (g << 8) | b
      const same = seen.find((colour) => colour.key === key)
      if (same) same.count++
      else seen.push({ at, key, light: r + g + b, count: 1 })
    }
  }
  if (drawn * 2 < by * by) return undefined
  // Every colour once: the middle one by lightness, so neither the outline nor a glint takes over.
  seen.sort((a, b) => a.light - b.light)
  const most = Math.max(...seen.map(({ count }) => count))
  return most > 1 ? seen.find(({ count }) => count === most)!.at : seen[Math.floor(seen.length / 2)]!.at
}

/** The texture key of an item's small icon, drawn once per game. */
export function smallIcon(scene: Phaser.Scene, itemId: string, by: number, keyPrefix: string): string {
  const key = `${keyPrefix}${itemId}`
  if (scene.textures.exists(key)) return key
  const { key: sheet, frame } = iconPicture(scene, itemId)
  const { source, cutX, cutY, cutWidth: side } = scene.textures.getFrame(sheet, frame)
  const reader = document.createElement('canvas')
  reader.width = reader.height = side
  const from = reader.getContext('2d')!
  from.drawImage(source.image as CanvasImageSource, cutX, cutY, side, side, 0, 0, side, side)
  const small = side / by
  const canvas = scene.textures.createCanvas(key, small, small)!
  const picture = canvas.getContext().createImageData(small, small)
  picture.data.set(shrinkPixels(from.getImageData(0, 0, side, side).data, side, by))
  canvas.getContext().putImageData(picture, 0, 0)
  canvas.refresh()
  return key
}
