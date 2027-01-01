import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import type Phaser from 'phaser'
import {
  WORK_MARK_ALPHA,
  WORK_MARK_COLOURS,
  WORK_MARK_CURRENT_KEY,
  WORK_MARK_KEY,
  WORK_MARK_SHAPE,
} from '../constants/interaction'
import { diamondMark, MARK_PIXEL, type DiamondMarkShape } from './diamondMask'

const BYTE = 255
const CHANNEL_SHIFT = { r: 16, g: 8 } as const

/** Colours and opacities of a diamond's contour, line and inside. */
export interface DiamondLook {
  colours: { contour: number; line: number; fill: number }
  alpha: { contour: number; line: number; fill: number }
}

/** Paints the two cell marks (waiting, being worked) pixel by pixel, so their edges are true 2:1 stairs. */
export function createWorkMarkTextures(scene: Phaser.Scene): void {
  const shape = { width: TILE_WIDTH, height: TILE_HEIGHT, ...WORK_MARK_SHAPE }
  const alpha = { contour: WORK_MARK_ALPHA.contour, line: 1 }
  paintDiamondTexture(scene, WORK_MARK_KEY, shape, {
    colours: WORK_MARK_COLOURS,
    alpha: { ...alpha, fill: WORK_MARK_ALPHA.fill },
  })
  paintDiamondTexture(scene, WORK_MARK_CURRENT_KEY, shape, {
    colours: WORK_MARK_COLOURS,
    alpha: { ...alpha, fill: WORK_MARK_ALPHA.currentFill },
  })
}

/**
 * A pixel-art iso diamond texture (once per key): a dark contour, a light line and an inside. With `dash` (px), the
 * contour and line break every `dash` columns (a cell that will be skipped, #401).
 */
export function paintDiamondTexture(
  scene: Phaser.Scene,
  key: string,
  shape: DiamondMarkShape,
  look: DiamondLook,
  dash?: number,
): void {
  if (!scene.textures.exists(key)) paintMarkTexture(scene, key, shape, diamondMark(shape), look, dash)
}

/** Paints a mark of any shape from its MarkPixels, row by row. */
export function paintMarkTexture(
  scene: Phaser.Scene,
  key: string,
  { width, height }: { width: number; height: number },
  mask: Uint8Array,
  look: DiamondLook,
  dash?: number,
): void {
  const texture = scene.textures.createCanvas(key, width, height)
  if (!texture) throw new Error(`cannot make texture "${key}"`)
  const image = texture.getContext().createImageData(width, height)
  mask.forEach((kind, i) => {
    if (kind === MARK_PIXEL.none) return
    if (dash && kind !== MARK_PIXEL.fill && Math.floor((i % width) / dash) % 2 === 1) return
    const part = kind === MARK_PIXEL.contour ? 'contour' : kind === MARK_PIXEL.line ? 'line' : 'fill'
    const colour = look.colours[part]
    image.data[i * 4] = (colour >> CHANNEL_SHIFT.r) & BYTE
    image.data[i * 4 + 1] = (colour >> CHANNEL_SHIFT.g) & BYTE
    image.data[i * 4 + 2] = colour & BYTE
    image.data[i * 4 + 3] = Math.round(look.alpha[part] * BYTE)
  })
  texture.getContext().putImageData(image, 0, 0)
  texture.refresh()
}
