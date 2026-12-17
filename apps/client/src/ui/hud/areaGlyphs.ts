import type { WorkAreaShape } from '@ff2/shared'
import type Phaser from 'phaser'
import { AREA_SLOT } from '../../constants/workArea'
import { PAPER_INK } from '../../constants/ui'

/** The dots of each shape's glyph on the chip, in steps from its middle (#401). */
const GLYPH_DOTS: Readonly<Record<WorkAreaShape, readonly [number, number][]>> = {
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
  square: [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => [x, y] as [number, number])),
}

/** The texture key of a shape's glyph. */
export const areaGlyphKey = (shape: WorkAreaShape): string => `${AREA_SLOT.dotKey}-${shape}`

/** Draws a shape's glyph once: square ink dots on a grid, the size of the slot so it centres on it. */
export function ensureAreaGlyph(scene: Phaser.Scene, shape: WorkAreaShape): string {
  const key = areaGlyphKey(shape)
  if (scene.textures.exists(key)) return key
  const { size, dotSize, dotStep } = AREA_SLOT
  const middle = Math.floor((size - dotSize) / 2)
  const g = scene.make.graphics({}, false)
  g.fillStyle(PAPER_INK)
  for (const [x, y] of GLYPH_DOTS[shape]) g.fillRect(middle + x * dotStep, middle + y * dotStep, dotSize, dotSize)
  g.generateTexture(key, size, size)
  g.destroy()
  return key
}
