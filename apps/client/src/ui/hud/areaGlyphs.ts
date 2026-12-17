import type { WorkAreaShape } from '@ff2/shared'
import type Phaser from 'phaser'
import { AREA_SLOT } from '../../constants/workArea'
import { PAPER_INK } from '../../constants/ui'

/** The plots of each shape's glyph, as grid steps (u along a garden row, v across it) from the centre (#401). */
const GLYPH_CELLS: Readonly<Record<WorkAreaShape, readonly [number, number][]>> = {
  one: [[0, 0]],
  line: [
    [-1, 0],
    [0, 0],
    [1, 0],
  ],
  cross: [
    [0, -1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [0, 1],
  ],
  square: [-1, 0, 1].flatMap((v) => [-1, 0, 1].map((u) => [u, v] as [number, number])),
}

/** The texture key of a shape's glyph. */
export const areaGlyphKey = (shape: WorkAreaShape): string => `${AREA_SLOT.dotKey}-${shape}`

/**
 * Draws a shape's glyph once (critic r1: the area in miniature, not dots): one small iso diamond per plot, laid out as
 * the plots lie on the ground, in the paper's ink; the size of the slot so it centres on it.
 */
export function ensureAreaGlyph(scene: Phaser.Scene, shape: WorkAreaShape): string {
  const key = areaGlyphKey(shape)
  if (scene.textures.exists(key)) return key
  const { size, diamond } = AREA_SLOT
  const middleX = size / 2
  const middleY = Math.floor((size - diamond.rows.length) / 2)
  const g = scene.make.graphics({}, false)
  g.fillStyle(PAPER_INK)
  for (const [u, v] of GLYPH_CELLS[shape]) {
    const cx = middleX + (u - v) * diamond.stepX
    const top = middleY + (u + v) * diamond.stepY
    diamond.rows.forEach((width, row) => g.fillRect(cx - width / 2, top + row, width, 1))
  }
  g.generateTexture(key, size, size)
  g.destroy()
  return key
}

/** A small padlock in the paper's ink (a locked shape in the fan), drawn once. */
export function ensureLockTexture(scene: Phaser.Scene): string {
  const { key, rects, width, height } = AREA_SLOT.lock
  if (scene.textures.exists(key)) return key
  const g = scene.make.graphics({}, false)
  g.fillStyle(PAPER_INK)
  for (const [x, y, w, h] of rects) g.fillRect(x, y, w, h)
  g.generateTexture(key, width, height)
  g.destroy()
  return key
}
