import type Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { ENERGY_TAG, PAPER_LABEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { iconFrame } from './icons'
import { addPaperSlice, addScreenText } from './paperSlice'

/**
 * The energy the marked work will cost, shown over the finger while painting (interface doc): "-6" beside the
 * energy icon, on a small paper tag up and to the left of the finger.
 */
export class EnergyCostTag {
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly icon: Phaser.GameObjects.Image
  private readonly text: Phaser.GameObjects.BitmapText
  private cost = -1

  constructor(scene: Phaser.Scene) {
    this.panel = addPaperSlice(scene, ENERGY_TAG.height, ENERGY_TAG.height, UI_DEPTH + 2)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, 'energia'))
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 3)
    this.text = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + 3)
    this.hide()
  }

  get isShown(): boolean {
    return this.panel.visible
  }

  get shownCost(): number | null {
    return this.isShown ? this.cost : null
  }

  /** Shows the cost at a screen point (art px of the canvas); a cost of 0 hides it. */
  show(cost: number, screenX: number, screenY: number): void {
    if (cost <= 0) {
      this.hide()
      return
    }
    if (cost !== this.cost) {
      this.cost = cost
      this.text.setText(`-${cost}`)
    }
    const { padding, height, offsetX, offsetY } = ENERGY_TAG
    const width = padding * 2 + PAPER_LABEL.iconSize + this.text.width + 1
    const left = Math.round(screenX + offsetX - width / 2)
    const top = Math.round(screenY + offsetY - height / 2)
    this.panel.setSize(width, height).setPosition(left, top).setVisible(true)
    this.icon.setPosition(left + padding - 1, Math.round(top + (height - PAPER_LABEL.iconSize) / 2)).setVisible(true)
    this.text.setPosition(left + padding + PAPER_LABEL.iconSize, Math.round(top + (height - this.text.height) / 2))
    this.text.setVisible(true)
  }

  hide(): void {
    this.panel.setVisible(false)
    this.icon.setVisible(false)
    this.text.setVisible(false)
  }
}
