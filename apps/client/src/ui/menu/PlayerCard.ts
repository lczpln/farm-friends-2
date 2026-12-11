import type Phaser from 'phaser'
import { MENU, MENU_LAYER, MENU_TEXT } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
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
 * The player's card at the top of the menu ("Som + ficha do jogador", Lucas 2026-12-11): the character's name, the
 * farm's name, and the Nível with the XP the farm has of it (the medal's ring shows the share, this the numbers).
 */
export class PlayerCard {
  private readonly name: Phaser.GameObjects.BitmapText
  private readonly farm: Phaser.GameObjects.BitmapText
  private readonly level: Phaser.GameObjects.BitmapText
  private readonly xp: Phaser.GameObjects.BitmapText

  constructor(scene: Phaser.Scene) {
    const text = () => addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + MENU_LAYER.content)
    this.name = text()
    this.farm = text()
    this.level = text()
    this.xp = text()
  }

  show(info: PlayerCardInfo): void {
    this.name.setText(info.name)
    this.farm.setText(info.farm)
    this.level.setText(MENU_TEXT.level(info.level))
    this.xp.setText(MENU_TEXT.xp(info.xp, info.span))
  }

  setVisible(visible: boolean): void {
    for (const t of this.texts()) t.setVisible(visible)
  }

  /** Lays the card out in a column from `left` to `right`, its top at `top`. */
  layout(left: number, right: number, top: number, alpha: number): void {
    const { line, gap } = MENU.card
    const lineTop = (i: number) => top + i * (line + gap)
    this.name.setPosition(left, lineTop(0))
    this.farm.setPosition(left, lineTop(1))
    this.level.setPosition(left, lineTop(2))
    this.xp.setPosition(right - this.xp.width, lineTop(2))
    for (const t of this.texts()) t.setAlpha(alpha)
  }

  private texts(): Phaser.GameObjects.BitmapText[] {
    return [this.name, this.farm, this.level, this.xp]
  }
}
