import type Phaser from 'phaser'

/** A line of atelier bitmap text, its anchor at (x, y) by `originX`/`originY`, on whole art pixels. */
export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  fontKey: string,
  text: string,
  originX = 0.5,
  originY = 0,
): Phaser.GameObjects.BitmapText {
  const line = scene.add.bitmapText(0, 0, fontKey, text).setOrigin(originX, originY)
  return placeWhole(line, x, y)
}

/** Puts an object so that its top-left corner lands on a whole art pixel (centred text can land on half). */
export function placeWhole<T extends Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Origin>(
  object: T & { width: number; height: number },
  x: number,
  y: number,
): T {
  const left = Math.round(x - object.width * object.originX)
  const top = Math.round(y - object.height * object.originY)
  object.setPosition(left + object.width * object.originX, top + object.height * object.originY)
  return object
}

/**
 * Changes a line's text and lays it again on whole art pixels at its anchor (x, y). Centred text that only changed
 * its words could land on a half pixel, and the nearest-pixel drawing would then drop a column of each letter.
 */
export function retext(line: Phaser.GameObjects.BitmapText, text: string, x: number, y: number): void {
  line.setText(text)
  placeWhole(line, x, y)
}

/** A centred line whose text changes (status and error messages), kept on whole pixels at its anchor. */
export class MessageLine {
  readonly line: Phaser.GameObjects.BitmapText

  constructor(
    scene: Phaser.Scene,
    private readonly x: number,
    private readonly y: number,
    fontKey: string,
    originY: number,
  ) {
    this.line = addText(scene, x, y, fontKey, '', 0.5, originY)
  }

  set(text: string): void {
    retext(this.line, text, this.x, this.y)
  }
}
