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
  square: squareOf([-1, 0, 1]),
  block: squareOf([-2, -1, 0, 1, 2]),
}

function squareOf(steps: readonly number[]): [number, number][] {
  return steps.flatMap((v) => steps.map((u) => [u, v] as [number, number]))
}

/** The texture key of a shape's glyph. */
export const areaGlyphKey = (shape: WorkAreaShape): string => `${AREA_SLOT.dotKey}-${shape}`

/**
 * Draws a shape's glyph once (critic r1, r2: the area in miniature, not dots): one iso diamond per plot, laid out as
 * the plots lie on the ground with air between them, in the paper's ink; the size of the slot so it centres on it.
 */
export function ensureAreaGlyph(scene: Phaser.Scene, shape: WorkAreaShape): string {
  const key = areaGlyphKey(shape)
  if (scene.textures.exists(key)) return key
  const { size } = AREA_SLOT
  const { rows, stepX, stepY } = AREA_SLOT.glyph[shape]
  const middle = size / 2
  const g = scene.make.graphics({}, false)
  g.fillStyle(PAPER_INK)
  for (const [u, v] of GLYPH_CELLS[shape]) {
    const cx = middle + (u - v) * stepX
    const top = Math.round(middle + (u + v) * stepY - rows.length / 2)
    rows.forEach((width, row) => g.fillRect(cx - width / 2, top + row, width, 1))
  }
  g.generateTexture(key, size, size)
  g.destroy()
  return key
}
