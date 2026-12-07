import { TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import type Phaser from 'phaser'
import {
  WORK_MARK_ALPHA,
  WORK_MARK_COLOURS,
  WORK_MARK_CURRENT_KEY,
  WORK_MARK_KEY,
  WORK_MARK_SHAPE,
} from '../constants/interaction'
import { diamondMark, MARK_PIXEL } from './diamondMask'

const BYTE = 255
const CHANNEL_SHIFT = { r: 16, g: 8 } as const

/** Paints the two cell marks (waiting, being worked) pixel by pixel, so their edges are true 2:1 stairs. */
export function createWorkMarkTextures(scene: Phaser.Scene): void {
  paintMark(scene, WORK_MARK_KEY, WORK_MARK_ALPHA.fill)
  paintMark(scene, WORK_MARK_CURRENT_KEY, WORK_MARK_ALPHA.currentFill)
}

function paintMark(scene: Phaser.Scene, key: string, fillAlpha: number): void {
  if (scene.textures.exists(key)) return
  const mask = diamondMark({ width: TILE_WIDTH, height: TILE_HEIGHT, ...WORK_MARK_SHAPE })
  const texture = scene.textures.createCanvas(key, TILE_WIDTH, TILE_HEIGHT)
  if (!texture) throw new Error(`cannot make texture "${key}"`)
  const image = texture.getContext().createImageData(TILE_WIDTH, TILE_HEIGHT)
  mask.forEach((kind, i) => {
    if (kind === MARK_PIXEL.none) return
    const [colour, alpha] =
      kind === MARK_PIXEL.contour
        ? [WORK_MARK_COLOURS.contour, WORK_MARK_ALPHA.contour]
        : kind === MARK_PIXEL.line
          ? [WORK_MARK_COLOURS.line, 1]
          : [WORK_MARK_COLOURS.fill, fillAlpha]
    image.data[i * 4] = (colour >> CHANNEL_SHIFT.r) & BYTE
    image.data[i * 4 + 1] = (colour >> CHANNEL_SHIFT.g) & BYTE
    image.data[i * 4 + 2] = colour & BYTE
    image.data[i * 4 + 3] = Math.round(alpha * BYTE)
  })
  texture.getContext().putImageData(image, 0, 0)
  texture.refresh()
}
