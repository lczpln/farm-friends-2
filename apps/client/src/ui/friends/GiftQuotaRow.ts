import { GIFT } from '@ff2/shared'
import Phaser from 'phaser'
import { ICONS_KEY, NAME_FONT_KEY } from '../../constants/entry'
import { FRIENDS_ICON, FRIENDS_QUOTA_LOOK, FRIENDS_SHEET } from '../../constants/friends'
import { GIFT_TEXT } from '../../constants/gifts'
import { ENERGY_COLOURS, MENU, MENU_LAYER } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { fillSegment } from '../kit/segments'
import { addScreenText } from '../paperSlice'

/**
 * The friends sheet's daily gift meter (#645): how many item units went out today, to all friends together. It stays
 * above the list while the list scrolls.
 */
export class GiftQuotaRow {
  private readonly icon: Phaser.GameObjects.Image
  private readonly label: Phaser.GameObjects.BitmapText
  private readonly count: Phaser.GameObjects.BitmapText
  private readonly note: Phaser.GameObjects.BitmapText
  private readonly meter: Phaser.GameObjects.Graphics
  private readonly rule: Phaser.GameObjects.Rectangle
  private sent = 0

  constructor(scene: Phaser.Scene) {
    const depth = UI_DEPTH + MENU_LAYER.content
    const ink = (font: string, text: string) =>
      addScreenText(scene, font, text).setTintMode(Phaser.TintModes.FILL).setTint(MENU.card.ink).setDepth(depth)
    this.icon = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, FRIENDS_ICON.gift)).setScrollFactor(0).setDepth(depth)
    // The name face has capitals only, and is narrow enough for the whole label beside the icon.
    this.label = ink(NAME_FONT_KEY, GIFT_TEXT.quota.toLocaleUpperCase('pt-BR'))
    this.count = ink(LABEL_FONT_KEY, '')
    this.note = ink(LABEL_FONT_KEY, GIFT_TEXT.quotaSpent)
    this.meter = scene.add.graphics().setScrollFactor(0).setDepth(depth)
    this.rule = scene.add
      .rectangle(0, 0, 1, FRIENDS_SHEET.rule.width, FRIENDS_SHEET.rule.colour)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
  }

  /** The units sent today; redraws the meter on a change. */
  set(sent: number): void {
    this.sent = sent
    this.count.setText(GIFT_TEXT.quotaCount(sent, GIFT.perSenderDay))
  }

  setVisible(visible: boolean): void {
    for (const part of [this.icon, this.label, this.count, this.meter, this.rule]) part.setVisible(visible)
    this.note.setVisible(visible && this.sent >= GIFT.perSenderDay)
  }

  /** Lays the row out from its top left, `width` wide, at the sheet's fade. */
  place(left: number, width: number, rowTop: number, alpha: number): void {
    const top = rowTop + FRIENDS_SHEET.quotaGap
    const { iconGap, iconMiddle, labelTop, meterMiddle, noteTop, segment, slot, countGap } = FRIENDS_QUOTA_LOOK
    const meterWidth = GIFT.perSenderDay * (segment.w + segment.gap) - segment.gap + slot.pad * 2
    const meterHeight = segment.h + slot.pad * 2
    const textWidth = Math.max(this.label.width, meterWidth + countGap + this.count.width)
    const start = Math.round(left + (width - this.icon.width - iconGap - textWidth) / 2)
    const textLeft = start + this.icon.width + iconGap
    const middle = top + meterMiddle
    this.icon.setPosition(start + this.icon.width / 2, top + iconMiddle)
    this.label.setPosition(textLeft, top + labelTop)
    this.count.setPosition(textLeft + meterWidth + countGap, Math.round(middle - this.count.height / 2))
    this.note.setPosition(Math.round(left + (width - this.note.width) / 2), top + noteTop)
    const meterTop = Math.round(middle - meterHeight / 2)
    this.meter.clear()
    this.meter.fillStyle(slot.rim).fillRect(textLeft, meterTop, meterWidth, meterHeight)
    for (let i = 0; i < GIFT.perSenderDay; i++) {
      const x = textLeft + slot.pad + i * (segment.w + segment.gap)
      const y = meterTop + slot.pad
      if (i < this.sent) fillSegment(this.meter, x, y, segment.w, segment.h, ENERGY_COLOURS.normal)
      else this.meter.fillStyle(slot.wood).fillRect(x, y, segment.w, segment.h)
    }
    for (const part of [this.icon, this.label, this.count, this.note, this.meter, this.rule]) part.setAlpha(alpha)
    this.rule
      .setPosition(left, Math.round(rowTop + FRIENDS_SHEET.quota - FRIENDS_SHEET.rule.width))
      .setSize(width, FRIENDS_SHEET.rule.width)
  }
}
