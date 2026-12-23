import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { BUBBLE_LIST } from '../constants/interaction'
import { LABEL_FONT_KEY } from '../constants/ui'

/**
 * The text of a list row beside its icon (#649). A container centred on the row, so it travels, springs, shrinks and
 * shakes with it.
 */
export class BubbleRowText {
  readonly container: Phaser.GameObjects.Container
  private readonly label: Phaser.GameObjects.BitmapText

  constructor(scene: Phaser.Scene) {
    this.label = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setOrigin(0, 0)
    this.container = scene.add.container(0, 0, [this.label]).setDepth(DEPTH.actionArc).setVisible(false)
  }

  show(text: string, x: number, y: number): void {
    this.label.setText(text)
    const { width, iconX, iconHalf, textGap } = BUBBLE_LIST
    this.label.setPosition(-width / 2 + iconX + iconHalf + textGap, -Math.round(this.label.height / 2))
    this.container.setPosition(x, y).setScale(1).setAlpha(1).setVisible(true)
  }

  hide(): void {
    this.container.setVisible(false)
  }
}
