import type Phaser from 'phaser'

/** Paints a small drawing written as rows of letters: each letter in `colours` is a square of `cell` px, others are empty. */
export function paintPixelRows(
  g: Phaser.GameObjects.Graphics,
  rows: readonly string[],
  colours: Readonly<Record<string, number>>,
  left: number,
  top: number,
  cell = 1,
): void {
  rows.forEach((row, y) =>
    [...row].forEach((letter, x) => {
      const colour = colours[letter]
      if (colour !== undefined) g.fillStyle(colour).fillRect(left + x * cell, top + y * cell, cell, cell)
    }),
  )
}
