import type Phaser from 'phaser'

/** Where an image hangs, from its piece's foot (art px), and how strongly it shows; change it to move or fade it. */
export interface Hung {
  x: number
  y: number
  alpha: number
  /** Its own size, on top of the piece's (a sign turning, a thing popping in). */
  scaleX: number
  scaleY: number
}

/**
 * Hangs an image on a map piece (a door on its building, the jar on the porch): it sorts `over` the piece, and moves,
 * grows, fades and hides with it. `shows`: whether it shows while its piece does.
 */
export function hangOnPiece(
  piece: Phaser.GameObjects.Image,
  image: Phaser.GameObjects.Image,
  { x, y, over }: { x: number; y: number; over: number },
  shows: () => boolean = () => true,
): Hung {
  const hung: Hung = { x, y, alpha: 1, scaleX: 1, scaleY: 1 }
  const align = () => {
    image
      .setPosition(piece.x + hung.x * piece.scaleX, piece.y + hung.y * piece.scaleY)
      .setDepth(piece.depth + over)
      .setScale(piece.scaleX * hung.scaleX, piece.scaleY * hung.scaleY)
      .setAlpha(piece.alpha * hung.alpha)
      .setVisible(piece.visible && shows())
  }
  align()
  const { events } = piece.scene
  events.on('postupdate', align)
  image.once('destroy', () => events.off('postupdate', align))
  piece.once('destroy', () => image.destroy())
  return hung
}
