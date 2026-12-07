/** The plot tile the benches stand crops on, as the game lays it (iso, 2:1). */
import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import { type Rgba, type RgbaImage } from './image'

/** An iso plot tile in art px (2:1), the game's tile at the art density. */
export const TILE_W = TILE_WIDTH
export const TILE_H = TILE_HEIGHT
export const PLOT_DRY: Rgba = [104, 73, 54, 255]
export const PLOT_WET: Rgba = [70, 48, 36, 255]
export const PLOT_RIM: Rgba = [84, 56, 40, 255]
export const GRASS: Rgba = [150, 164, 84, 255]

/** A plot tile centred on (cx, cy), `scale` screen px per art px. */
export function plot(im: RgbaImage, cx: number, cy: number, scale: number, wet = false): void {
  im.isoTile(cx, cy, Math.floor((TILE_H * scale) / 2), wet ? PLOT_WET : PLOT_DRY, PLOT_RIM)
}
