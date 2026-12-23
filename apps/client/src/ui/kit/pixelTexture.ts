import type Phaser from 'phaser'

/** A small picture written as text: one string per row, one letter per screen px, each letter's colour. */
export interface PixelPicture {
  key: string
  rows: readonly string[]
  colours: Readonly<Record<string, number>>
}

/** Draws the picture as a texture, once; a letter without a colour stays clear. */
export function ensurePixelTexture(scene: Phaser.Scene, { key, rows, colours }: PixelPicture): void {
  if (scene.textures.exists(key)) return
  const g = scene.make.graphics({}, false)
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const colour = colours[row[x]!]
      if (colour !== undefined) g.fillStyle(colour).fillRect(x, y, 1, 1)
    }
  })
  g.generateTexture(key, rows[0]!.length, rows.length)
  g.destroy()
}
