import type Phaser from 'phaser'
import { HUD_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { ORDERS_LOOK, ORDERS_TEXT } from '../constants/orders'
import { DURATION_ICON } from '../ui/duration'
import { iconFrame } from '../ui/icons'
import { addScreenText } from '../ui/paperSlice'
import { centreInkOn } from '../ui/textInk'

/** The board's foot: "Reseta em", a clock and the time left until new orders come (Lucas 2026-12-24). */
export class OrderFoot {
  private readonly words: Phaser.GameObjects.BitmapText
  private readonly clock: Phaser.GameObjects.Image
  private readonly wait: Phaser.GameObjects.BitmapText

  constructor(scene: Phaser.Scene, depth: number) {
    const { size } = ORDERS_LOOK.clock
    this.words = addScreenText(scene, HUD_FONT_KEY, ORDERS_TEXT.resets).setDepth(depth)
    this.clock = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, DURATION_ICON))
      .setDisplaySize(size, size)
      .setScrollFactor(0)
      .setDepth(depth)
    this.wait = addScreenText(scene, HUD_FONT_KEY).setDepth(depth)
  }

  /** The three in a row, centred on (x, y). */
  place(x: number, y: number, wait: string): void {
    const { size, gap } = ORDERS_LOOK.clock
    this.wait.setText(wait)
    const width = this.words.width + gap + size + gap + this.wait.width
    const left = Math.round(x - width / 2)
    const clockLeft = left + this.words.width + gap
    centreInkOn(this.words, left + this.words.width / 2, y)
    this.clock.setPosition(clockLeft + size / 2, Math.round(y))
    centreInkOn(this.wait, clockLeft + size + gap + this.wait.width / 2, y)
  }

  setVisible(visible: boolean): void {
    for (const part of this.parts) part.setVisible(visible)
  }

  setAlpha(alpha: number): void {
    for (const part of this.parts) part.setAlpha(alpha)
  }

  private get parts(): readonly (Phaser.GameObjects.BitmapText | Phaser.GameObjects.Image)[] {
    return [this.words, this.clock, this.wait]
  }
}
