import type Phaser from 'phaser'
import { HUD_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { ENERGY_TAG, FLOAT_LABEL, UI_DEPTH } from '../constants/ui'
import type { Box } from '../names/nameBox'
import { iconFrame } from './icons'
import { clearOfTargets } from './kit/touchPoint'
import { addScreenText } from './paperSlice'

/**
 * What the finger is about to spend: the energy the marked work will cost, or the pieces a line of fence takes, shown
 * over the finger while painting (interface doc): the icon and "-6" up and to the left of the finger, whole on the screen. No paper under it (Lucas, 2026-12-11): it is drawn like the "-2" and "+XP"
 * that rise from the work, outlined in the HUD font, so every number an action spends or earns looks the same.
 */
const ENERGY_ICON = 'energia'

export class EnergyCostTag {
  private readonly icon: Phaser.GameObjects.Image
  private readonly text: Phaser.GameObjects.BitmapText
  private cost = -1
  private iconId: string = ENERGY_ICON

  constructor(
    private readonly scene: Phaser.Scene,
    /** What hangs on the screen for a finger (a queue's numbers): the cost shows clear of it. */
    private readonly targets: () => readonly Box[],
  ) {
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, ENERGY_ICON))
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 3)
    this.text = addScreenText(scene, HUD_FONT_KEY).setDepth(UI_DEPTH + 3)
    this.hide()
  }

  get isShown(): boolean {
    return this.text.visible
  }

  get shownCost(): number | null {
    return this.isShown ? this.cost : null
  }

  /** Shows the cost at a screen point (art px of the canvas); a cost of 0 hides it. */
  show(cost: number, screenX: number, screenY: number, iconId = ENERGY_ICON): void {
    if (cost <= 0) {
      this.hide()
      return
    }
    if (cost !== this.cost) {
      this.cost = cost
      this.text.setText(`-${cost}`)
    }
    if (iconId !== this.iconId) {
      this.iconId = iconId
      this.icon.setFrame(iconFrame(this.scene, iconId))
    }
    const { offsetX, offsetY, screenMargin } = ENERGY_TAG
    const { x, y: middle } = clearOfTargets({ x: screenX + offsetX, y: screenY + offsetY }, this.targets())
    const iconWidth = this.icon.width + FLOAT_LABEL.iconGap
    const width = iconWidth + this.text.width
    const left = Math.round(
      Math.max(screenMargin, Math.min(x - width / 2, this.scene.scale.width - screenMargin - width)),
    )
    const centreY = Math.max(screenMargin + this.icon.height / 2, middle)
    this.icon.setPosition(left, Math.round(centreY - this.icon.height / 2)).setVisible(true)
    this.text.setPosition(left + iconWidth, Math.round(centreY - this.text.height / 2)).setVisible(true)
  }

  hide(): void {
    this.icon.setVisible(false)
    this.text.setVisible(false)
  }
}
