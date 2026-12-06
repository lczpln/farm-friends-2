import { energyAt, type PlayerDoc } from '@ff2/shared'
import type Phaser from 'phaser'
import { LABEL_FONT_KEY, HUD_BAR, HUD_TEXT, UI_DEPTH } from '../constants/ui'
import { ICONS_KEY } from '../constants/entry'
import { iconFrame } from './icons'
import { addPaperSlice, addScreenText } from './paperSlice'

/**
 * The farm's top bar (information only, interface doc): energy now / max, réis and the Nível. Fixed to the screen
 * at the top left. Text changes only when a shown number changes, so a refresh every second costs nothing.
 */
export class FarmHud {
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly energyIcon: Phaser.GameObjects.Image
  private readonly energy: Phaser.GameObjects.BitmapText
  private readonly coinIcon: Phaser.GameObjects.Image
  private readonly reis: Phaser.GameObjects.BitmapText
  private readonly level: Phaser.GameObjects.BitmapText
  private shown = ''

  constructor(scene: Phaser.Scene) {
    this.panel = addPaperSlice(scene, HUD_BAR.height, HUD_BAR.height)
    const icon = (id: string) =>
      scene.add
        .image(0, 0, ICONS_KEY, iconFrame(scene, id))
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + 1)
    this.energyIcon = icon('energia')
    this.energy = addScreenText(scene, LABEL_FONT_KEY)
    this.coinIcon = icon('moeda')
    this.reis = addScreenText(scene, LABEL_FONT_KEY)
    this.level = addScreenText(scene, LABEL_FONT_KEY)
  }

  /** Shows the doc's numbers at `now`. */
  update(doc: PlayerDoc, now: number): void {
    const energy = `${Math.floor(energyAt(doc.energy, now))}/${doc.energy.max}`
    const reis = String(doc.wallet.reis)
    const level = `${HUD_TEXT.level} ${doc.progress.level}`
    const key = `${energy}|${reis}|${level}`
    if (key === this.shown) return
    this.shown = key
    this.energy.setText(energy)
    this.reis.setText(reis)
    this.level.setText(level)
    this.layout()
  }

  private layout(): void {
    const { margin, height, padding, iconGap, groupGap, iconSize } = HUD_BAR
    const middle = margin + height / 2
    const iconTop = Math.round(middle - iconSize / 2)
    const textTop = (text: Phaser.GameObjects.BitmapText) => Math.round(middle - text.height / 2)
    let x = margin + padding
    for (const [icon, text] of [
      [this.energyIcon, this.energy],
      [this.coinIcon, this.reis],
      [undefined, this.level],
    ] as const) {
      if (icon) {
        icon.setPosition(x, iconTop)
        x += iconSize + iconGap
      }
      text.setPosition(x, textTop(text))
      x += text.width + groupGap
    }
    this.panel.setPosition(margin, margin).setSize(x - groupGap + padding - margin, height)
  }
}
