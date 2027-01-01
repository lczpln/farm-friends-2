import { PLACE_STEP_TILES, TILE_HEIGHT, TILE_WIDTH } from '@ff2/shared'
import type Phaser from 'phaser'
import { MARK_PIXEL } from '../work/diamondMask'
import { paintMarkTexture, type DiamondLook } from '../work/workMarkTextures'
import type { GroundCell } from './moveCells'

/** A mark's size in world px, and where its top left corner lies. */
export interface GroundMarkBox {
  left: number
  top: number
  width: number
  height: number
}

/** Rows of the mark's edge (its horizontal px are twice as many: 2:1 stairs). */
export interface GroundMarkEdge {
  contour: number
  line: number
}

/** One way a mark is drawn. */
export interface GroundMarkLook extends DiamondLook {
  key: string
  /** Breaks its edge every so many px. */
  dash?: number
}

const CELL_WIDTH = TILE_WIDTH * PLACE_STEP_TILES
const CELL_HEIGHT = TILE_HEIGHT * PLACE_STEP_TILES

/** More cells than any map has along a side, so each has a number of its own. */
const CELL_KEY_STRIDE = 4096
const cellKey = (column: number, row: number): number => column * CELL_KEY_STRIDE + row

export function markBox(cells: readonly GroundCell[]): GroundMarkBox {
  let left = Infinity
  let right = -Infinity
  let top = Infinity
  let bottom = -Infinity
  for (const { column, row } of cells) {
    const x = ((column - row) * CELL_WIDTH) / 2
    const y = ((column + row) * CELL_HEIGHT) / 2
    left = Math.min(left, x - CELL_WIDTH / 2)
    right = Math.max(right, x + CELL_WIDTH / 2)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + CELL_HEIGHT)
  }
  return { left, top, width: right - left, height: bottom - top }
}

/** The cells as one shape with one edge round it, as a MarkPixel for each px of its box, row by row. */
export function groundMask(cells: readonly GroundCell[], box: GroundMarkBox, edge: GroundMarkEdge): Uint8Array {
  const { left, top, width, height } = box
  const taken = new Set(cells.map(({ column, row }) => cellKey(column, row)))
  const covered = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const across = (left + x + 0.5) / CELL_WIDTH
      const down = (top + y + 0.5) / CELL_HEIGHT
      if (taken.has(cellKey(Math.floor(down + across), Math.floor(down - across)))) covered[y * width + x] = 1
    }
  }
  const isCovered = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && !!covered[y * width + x]
  const isInside = (x: number, y: number, rows: number) =>
    isCovered(x, y - rows) && isCovered(x, y + rows) && isCovered(x - 2 * rows, y) && isCovered(x + 2 * rows, y)
  return covered.map((is, i) => {
    if (!is) return MARK_PIXEL.none
    const x = i % width
    const y = Math.floor(i / width)
    if (!isInside(x, y, edge.contour)) return MARK_PIXEL.contour
    return isInside(x, y, edge.contour + edge.line) ? MARK_PIXEL.fill : MARK_PIXEL.line
  })
}

/**
 * The texture of a mark over these cells, drawn once for each shape and look: the key says both, so a shape already
 * drawn is used again, here or by another map on show (`mapViewer`).
 */
export function groundMarkTexture(
  scene: Phaser.Scene,
  cells: readonly GroundCell[],
  box: GroundMarkBox,
  look: GroundMarkLook,
  edge: GroundMarkEdge,
): string {
  const first = cells[0]!
  const shape = cells.map(({ column, row }) => `${column - first.column},${row - first.row}`).join(' ')
  const key = `${look.key} ${shape}`
  if (!scene.textures.exists(key)) paintMarkTexture(scene, key, box, groundMask(cells, box, edge), look, look.dash)
  return key
}
