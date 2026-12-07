/**
 * Pixel-art iso diamonds (2:1 stairs, two pixels across for each pixel down), as masks a texture is painted from.
 * Pure so the shapes can be tested without Phaser.
 */

/** What a pixel of a marker is: outside, its dark contour, its light line, or its inside. */
export const MARK_PIXEL = { none: 0, contour: 1, line: 2, fill: 3 } as const
export type MarkPixel = (typeof MARK_PIXEL)[keyof typeof MARK_PIXEL]

/** How a cell marker is drawn, in px of the tile it sits on. */
export interface DiamondMarkShape {
  /** The tile's size (2:1). */
  width: number
  height: number
  /** Rows left clear inside the tile's edge, so marks on neighbouring cells stay apart. */
  inset: number
  /** Rows of the light line. */
  line: number
  /** Rows of dark contour outside the line (it keeps the line readable on pale soil). */
  contour: number
}

/** Whether pixel (x, y) lies in the iso diamond `rows` rows inside the tile's edge. */
function insideDiamond(x: number, y: number, width: number, height: number, rows: number): boolean {
  const halfHeight = height / 2 - rows
  if (halfHeight <= 0) return false
  const halfWidth = halfHeight * (width / height)
  const dx = Math.abs(x + 0.5 - width / 2)
  const dy = Math.abs(y + 0.5 - height / 2)
  return dx / halfWidth + dy / halfHeight <= 1
}

/** The marker as one MarkPixel per pixel, row by row (width * height). */
export function diamondMark(shape: DiamondMarkShape): Uint8Array {
  const { width, height, inset, line, contour } = shape
  const mask = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let kind: MarkPixel = MARK_PIXEL.none
      if (insideDiamond(x, y, width, height, inset + contour + line)) kind = MARK_PIXEL.fill
      else if (insideDiamond(x, y, width, height, inset + contour)) kind = MARK_PIXEL.line
      else if (insideDiamond(x, y, width, height, inset)) kind = MARK_PIXEL.contour
      mask[y * width + x] = kind
    }
  }
  return mask
}
