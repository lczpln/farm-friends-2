import Phaser from 'phaser'
import { BUTTON_FONT_KEY } from '../../constants/entry'
import { MENU_SCENE } from '../../constants/entryArt'
import { MENU, MENU_LAYER, MENU_TEXT } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { REPUTATION_BAR } from '../../constants/reputation'
import { ReputationBar } from './ReputationBar'
import { fillSegment } from '../kit/segments'
import { addScreenText } from '../paperSlice'

/** The names and the XP bar, then the reputation bar. */
export const PLAYER_CARD_HEIGHT = MENU.card.height + MENU.card.reputationGap + REPUTATION_BAR.height

/** Where the reputation bar starts, from the card's top. */
export const CARD_REPUTATION_TOP = MENU.card.height + MENU.card.reputationGap

/** What the card shows, read as the menu opens and as it changes meanwhile. */
export interface PlayerCardInfo {
  name: string
  farm: string
  /** XP inside the level, and what the level holds. */
  xp: number
  span: number
  /** The score as it stands now (#646). */
  reputation: number
}

/**
 * The player's card at the top of the menu ("Som + ficha do jogador", Lucas 2026-12-11; critiques r1 and r2): the
 * character's name large in the paper's ink, the farm's name lighter under it, and an XP bar in the medal ring's gold
 * with the numbers inside. The Nível itself is the lit HUD medal the menu hangs from.
 */
export class PlayerCard {
  private readonly name: Phaser.GameObjects.BitmapText
  /** The name in the paper's face, when the large face is too wide for the paper. */
  private readonly smallName: Phaser.GameObjects.BitmapText
  private readonly farm: Phaser.GameObjects.BitmapText
  private readonly xpTrack: Phaser.GameObjects.NineSlice
  private readonly reputation: ReputationBar
  private readonly xpFill: Phaser.GameObjects.Graphics
  private readonly xpNumber: Phaser.GameObjects.BitmapText
  private share = 0

  constructor(
    scene: Phaser.Scene,
    private readonly width: number,
    onReputation: () => void,
  ) {
    const depth = UI_DEPTH + MENU_LAYER.content
    // The button face filled with ink: its outline and fill become one dark letter, the paper's title.
    this.name = addScreenText(scene, BUTTON_FONT_KEY)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(MENU.card.ink)
      .setDepth(depth)
    this.smallName = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    this.farm = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    const { xpSlice, xpSliceY, xpGrow } = MENU.card
    const slotHeight = scene.textures.getFrame(MENU_SCENE.xpTrack).height + xpGrow
    this.xpTrack = scene.add
      .nineslice(0, 0, MENU_SCENE.xpTrack, undefined, width, slotHeight, xpSlice, xpSlice, xpSliceY, xpSliceY)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.slot)
    this.reputation = new ReputationBar(scene).onTap(onReputation)
    this.xpFill = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.fill)
    // Ink without an outline, calm over the bar (critique final note).
    this.xpNumber = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.reputation.owns(gameObject)
  }

  show(info: PlayerCardInfo): void {
    this.name.setText(info.name)
    this.smallName.setText(info.name)
    this.farm.setText(info.farm)
    this.xpNumber.setText(MENU_TEXT.xp(info.xp, info.span))
    this.reputation.show(info.reputation)
    this.share = info.span > 0 ? Math.min(1, info.xp / info.span) : 0
  }

  setVisible(visible: boolean): void {
    for (const o of this.parts()) o.setVisible(visible)
    this.reputation.setVisible(visible)
    if (!visible) return
    // The name keeps the large face while it fits the paper.
    const fits = this.name.width <= this.xpTrack.width
    this.name.setVisible(fits)
    this.smallName.setVisible(!fits)
  }

  /** Lays the card out from its top left (its height is PLAYER_CARD_HEIGHT), at the sheet's fade. */
  layout(left: number, top: number, alpha: number): void {
    const { height, lineGap, farmAlpha } = MENU.card
    const name = this.name.visible ? this.name : this.smallName
    const blockHeight = name.height + lineGap + this.farm.height + lineGap + this.xpTrack.height
    let y = top + Math.round((height - blockHeight) / 2)
    this.name.setPosition(left, y)
    this.smallName.setPosition(left, y)
    y += name.height + lineGap
    this.farm.setPosition(left, y)
    y += this.farm.height + lineGap
    this.xpTrack.setPosition(left, y)
    this.xpNumber.setPosition(
      left + Math.round((this.xpTrack.width - this.xpNumber.width) / 2),
      y + Math.round((this.xpTrack.height - this.xpNumber.height) / 2),
    )
    for (const o of this.parts()) o.setAlpha(alpha)
    this.farm.setAlpha(alpha * farmAlpha)
    this.drawXp()
    this.reputation.layout(left, top + height + MENU.card.reputationGap, this.width, alpha)
  }

  private parts(): (Phaser.GameObjects.Components.AlphaSingle & Phaser.GameObjects.Components.Visible)[] {
    return [this.name, this.smallName, this.farm, this.xpTrack, this.xpFill, this.xpNumber]
  }

  /** Pressed paper the whole length, the gold up to the share of the level the farm has (never less than a sliver). */
  private drawXp(): void {
    const inset = MENU.card.xpInset
    const x = this.xpTrack.x + inset
    const y = this.xpTrack.y + inset
    const width = this.xpTrack.width - inset * 2
    const height = this.xpTrack.height - inset * 2
    const gold = Math.max(MENU.card.xpMinGold, Math.round(width * this.share))
    this.xpFill.clear()
    fillSegment(this.xpFill, x, y, width, height, MENU.xpEmptyTones)
    fillSegment(this.xpFill, x, y, gold, height, MENU.xpTones)
  }
}
