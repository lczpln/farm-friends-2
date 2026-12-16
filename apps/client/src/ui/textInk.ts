import type Phaser from 'phaser'

/** The box a bitmap text's glyphs actually cover, in its local px (from its top left before the origin). */
export interface InkBox {
  left: number
  top: number
  right: number
  bottom: number
}

/** Where the glyphs of `text` are drawn: their rects, not the pen's advance and line height Phaser measures by. */
export function inkBox(text: Phaser.GameObjects.BitmapText): InkBox | null {
  const characters = text.getTextBounds(false).characters
  if (characters.length === 0) return null
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (const c of characters) {
    box.left = Math.min(box.left, c.x)
    box.top = Math.min(box.top, c.y)
    box.right = Math.max(box.right, c.x + c.w)
    box.bottom = Math.max(box.bottom, c.y + c.h)
  }
  return box
}

/**
 * Centres a bitmap text's ink on (x, y), on whole pixels, and makes that ink middle its origin (so a pop or a breath
 * scales from it). Phaser's own middle is the pen's advance and the line's height, which leaves a digit like "1" or a
 * font with room under the baseline visibly off a disc's centre (Lucas, #165). Call again after `setText`.
 */
export function centreInkOn(text: Phaser.GameObjects.BitmapText, x: number, y: number): void {
  const ink = inkBox(text)
  if (!ink || text.width === 0 || text.height === 0) {
    text.setOrigin(0.5, 0.5).setPosition(Math.round(x), Math.round(y))
    return
  }
  const middleX = (ink.left + ink.right) / 2
  const middleY = (ink.top + ink.bottom) / 2
  text.setOrigin(middleX / text.width, middleY / text.height)
  // The top left must land on a whole pixel, or the glyphs lose a column or row.
  text.setPosition(Math.round(x - middleX) + middleX, Math.round(y - middleY) + middleY)
}
