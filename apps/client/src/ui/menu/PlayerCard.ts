import type Phaser from 'phaser'
import { BUTTON_FONT_KEY, HUD_FONT_KEY } from '../../constants/entry'
import { HUD_SCENE, MENU_SCENE } from '../../constants/entryArt'
import { MEDAL_NUMBER, MENU, MENU_LAYER, MENU_TEXT } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { fillSegment } from '../kit/segments'
import { addScreenText } from '../paperSlice'

/** What the card shows, read each time the menu opens. */
export interface PlayerCardInfo {
  name: string
  farm: string
  level: number
  /** XP inside the level, and what the level holds. */
  xp: number
  span: number
}

/**
 * The player's card at the top of the menu ("Som + ficha do jogador", Lucas 2026-12-11; critique r1: a picture, not
 * three lines of text): the Nível on a big wood medal, the character's name in the button face beside it, the farm's
 * name lighter under it, and an XP bar in the medal ring's gold and groove with the numbers inside.
 */
export class PlayerCard {
  private readonly medal: Phaser.GameObjects.Image
  private readonly levelShadow: Phaser.GameObjects.BitmapText
  private readonly level: Phaser.GameObjects.BitmapText
  private readonly name: Phaser.GameObjects.BitmapText
  /** The name in the paper's face, when the button face is too wide for the column. */
  private readonly smallName: Phaser.GameObjects.BitmapText
  private readonly farm: Phaser.GameObjects.BitmapText
  private readonly xpTrack: Phaser.GameObjects.Image
  private readonly xpFill: Phaser.GameObjects.Graphics
  private readonly xpNumber: Phaser.GameObjects.BitmapText
  private share = 0

  constructor(private readonly scene: Phaser.Scene) {
    const depth = UI_DEPTH + MENU_LAYER.content
    this.medal = scene.add
      .image(0, 0, HUD_SCENE.medal)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.levelShadow = addScreenText(scene, BUTTON_FONT_KEY).setTint(MEDAL_NUMBER.shadowColour).setDepth(depth)
    this.level = addScreenText(scene, BUTTON_FONT_KEY).setDepth(depth)
    this.name = addScreenText(scene, BUTTON_FONT_KEY).setDepth(depth)
    this.smallName = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    this.farm = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    this.xpTrack = scene.add
      .image(0, 0, MENU_SCENE.xpTrack)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.xpFill = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.fill)
    this.xpNumber = addScreenText(scene, HUD_FONT_KEY).setDepth(depth)
  }

  show(info: PlayerCardInfo): void {
    for (const text of [this.level, this.levelShadow]) text.setText(String(info.level))
    this.name.setText(info.name)
    this.smallName.setText(info.name)
    this.farm.setText(info.farm)
    this.xpNumber.setText(MENU_TEXT.xp(info.xp, info.span))
    this.share = info.span > 0 ? Math.min(1, info.xp / info.span) : 0
  }

  setVisible(visible: boolean): void {
    for (const o of this.parts()) o.setVisible(visible)
    if (!visible) return
    // The name keeps the button face while it fits beside the medal.
    const fits = this.name.width <= this.xpTrack.width
    this.name.setVisible(fits)
    this.smallName.setVisible(!fits)
  }

  /** Lays the card out from its top left (its height is MENU.card.height), at the sheet's fade. */
  layout(left: number, top: number, alpha: number): void {
    const { height, gap, lineGap, farmAlpha } = MENU.card
    this.medal.setPosition(left, top + Math.round((height - this.medal.height) / 2))
    this.placeLevel()
    const column = left + this.medal.width + gap
    const name = this.name.visible ? this.name : this.smallName
    const blockHeight = name.height + lineGap + this.farm.height + lineGap + this.xpTrack.height
    let y = top + Math.round((height - blockHeight) / 2)
    this.name.setPosition(column, y)
    this.smallName.setPosition(column, y)
    y += name.height + lineGap
    this.farm.setPosition(column, y)
    y += this.farm.height + lineGap
    this.xpTrack.setPosition(column, y)
    this.xpNumber.setPosition(
      column + Math.round((this.xpTrack.width - this.xpNumber.width) / 2),
      y + Math.round((this.xpTrack.height - this.xpNumber.height) / 2),
    )
    for (const o of this.parts()) o.setAlpha(alpha)
    this.farm.setAlpha(alpha * farmAlpha)
    this.drawXp()
  }

  private parts(): (Phaser.GameObjects.Components.AlphaSingle & Phaser.GameObjects.Components.Visible)[] {
    return [
      this.medal,
      this.levelShadow,
      this.level,
      this.name,
      this.smallName,
      this.farm,
      this.xpTrack,
      this.xpFill,
      this.xpNumber,
    ]
  }

  /** The number centred on the disc on whole pixels, with the HUD medal's 1 px shadow. */
  private placeLevel(): void {
    const x = Math.round(this.medal.x + (this.medal.width - this.level.width) / 2)
    const y = Math.round(this.medal.y + (this.medal.height - this.level.height) / 2)
    this.level.setPosition(x, y)
    this.levelShadow.setPosition(x + MEDAL_NUMBER.shadowOffset, y + MEDAL_NUMBER.shadowOffset)
  }

  /** The groove the whole length, the gold up to the share of the level the farm has. */
  private drawXp(): void {
    const inset = MENU.card.xpInset
    const x = this.xpTrack.x + inset
    const y = this.xpTrack.y + inset
    const width = this.xpTrack.width - inset * 2
    const height = this.xpTrack.height - inset * 2
    const gold = Math.round(width * this.share)
    this.xpFill.clear()
    fillSegment(this.xpFill, x, y, width, height, MENU.emptyTones)
    if (gold > 0) fillSegment(this.xpFill, x, y, gold, height, MENU.xpTones)
  }
}
