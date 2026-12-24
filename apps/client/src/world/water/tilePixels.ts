import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import { TILE_PX, type TileMask } from './waterMap'

/** How opaque a px must be to count as drawn (0..255). */
export const DRAWN_ALPHA = 128

/** Atelier's water, its shallows and its rim: bluer than red, and not a grass green. */
const GREEN_OVER_BLUE = 1.27
export const isWaterColour = (r: number, g: number, b: number): boolean => b > r && b * GREEN_OVER_BLUE > g

/** Reads parts of drawn pictures back as RGBA px. */
export function createPixelReader(): (
  source: CanvasImageSource,
  x: number,
  y: number,
  width: number,
  height: number,
) => Uint8ClampedArray {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  return (source, x, y, width, height) => {
    context.canvas.width = width
    context.canvas.height = height
    context.drawImage(source, x, y, width, height, 0, 0, width, height)
    return context.getImageData(0, 0, width, height).data
  }
}

/** Tells the px of the ground tileset's tiles apart, each tile read once. */
export function tileMasksOf(sheet: CanvasImageSource & { width: number }): (tile: number) => TileMask {
  const read = createPixelReader()
  const columns = Math.floor(sheet.width / TILE_WIDTH)
  const masks = new Map<number, TileMask>()
  return (tile) => {
    if (!masks.has(tile)) {
      const x = (tile % columns) * TILE_WIDTH
      const y = Math.floor(tile / columns) * TILE_HEIGHT
      masks.set(tile, maskOf(read(sheet, x, y, TILE_WIDTH, TILE_HEIGHT)))
    }
    return masks.get(tile)
  }
}

function maskOf(px: Uint8ClampedArray): TileMask {
  const mask = new Uint8Array(px.length / 4)
  let wet = false
  for (let i = 0; i < mask.length; i++) {
    if (px[i * 4 + 3]! < DRAWN_ALPHA) continue
    const water = isWaterColour(px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!)
    mask[i] = water ? TILE_PX.water : TILE_PX.land
    wet ||= water
  }
  return wet ? mask : undefined
}
