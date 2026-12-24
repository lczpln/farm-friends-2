import Phaser from 'phaser'
import { FRIENDS_SHEET } from '../../constants/friends'
import type { WoodSheet } from '../kit/WoodSheet'

/**
 * The foot of a sheet drawn again over its list: the paper's edge under the list's window and the wood below it. A line
 * that runs past the window goes under the wood, so part of a person shows and the list reads as one that scrolls. It
 * takes the taps there and just past the sheet, so what is hidden is never touched.
 */
export class SheetFoot {
  private readonly parts: readonly Phaser.GameObjects.Image[]

  constructor(
    scene: Phaser.Scene,
    private readonly sheet: WoodSheet,
    depth: number,
  ) {
    this.parts = [sheet.frame, sheet.paper].map((picture) =>
      scene.add
        .image(0, 0, picture.texture.key)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(depth)
        .setInteractive(new Phaser.Geom.Rectangle(0, 0, 0, 0), Phaser.Geom.Rectangle.Contains),
    )
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.parts.some((part) => part === gameObject)
  }

  setVisible(visible: boolean): void {
    for (const part of this.parts) part.setVisible(visible)
  }

  /** Covers the sheet from the screen line `top` down, at the sheet's place and fade. */
  place(top: number, alpha: number): void {
    const pictures = [this.sheet.frame, this.sheet.paper]
    this.parts.forEach((part, index) => {
      const { x, y, width, height } = pictures[index]!
      const cut = top - y
      part
        .setCrop(0, cut, width, height - cut)
        .setPosition(x, y)
        .setAlpha(alpha)
      ;(part.input!.hitArea as Phaser.Geom.Rectangle).setTo(0, cut, width, height - cut + FRIENDS_SHEET.underWindow)
    })
  }
}
