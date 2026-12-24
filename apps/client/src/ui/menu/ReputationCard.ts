import Phaser from 'phaser'
import { HUD_FONT_KEY, NAME_FONT_INFO_KEY, NAME_FONT_KEY } from '../../constants/entry'
import { MENU, MENU_LAYER } from '../../constants/hud'
import { REPUTATION_BAR, REPUTATION_PAGE, REPUTATION_TEXT, REPUTATION_WORDS } from '../../constants/reputation'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { fontMetrics } from '../atelierFont'
import { addIcon } from '../icons'
import { fillSegment } from '../kit/segments'
import { centreInkOn, inkBox } from '../textInk'
import { ensureReputationCard } from './reputationCardArt'
import type { BonusLine, PointsLine, ReputationSide, SideDetails } from './reputationDetails'

const { card: CARD, bonus: BONUS, action: ACTION, ink: INK } = REPUTATION_PAGE
const INNER = CARD.width - 2 * CARD.pad
const INNER_RIGHT = CARD.width - CARD.pad

/** One side of the bar on the details page: what it gives now and at most, then what moves the score its way. */
export class ReputationCard {
  private readonly body: Phaser.GameObjects.Container
  private readonly fill: Phaser.GameObjects.Graphics
  private share = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly side: ReputationSide,
  ) {
    this.fill = scene.add.graphics()
    this.body = scene.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.content)
  }

  /** `on`: the player stands on this side of the bar. */
  show(details: SideDetails, on: boolean): void {
    const { scene, side, body } = this
    body.remove(this.fill)
    body.removeAll(true)
    this.share = details.share
    const key = ensureReputationCard(scene, side, on)
    const shade = scene.add.image(CARD.shade.x, CARD.shade.y, key).setOrigin(0, 0)
    shade.setTintMode(Phaser.TintModes.FILL).setTint(MENU.card.ink).setAlpha(CARD.shade.alpha)
    // The left card's shade never shows past the line the two cards share.
    if (side === 'bad') shade.setCrop(0, 0, CARD.width - CARD.shade.x, CARD.height)
    const title = scene.add.bitmapText(0, 0, HUD_FONT_KEY, REPUTATION_TEXT.title[side])
    centreInkOn(title, CARD.width / 2, CARD.head / 2 + 1)
    const rule = scene.add.rectangle(CARD.pad, REPUTATION_PAGE.rule.y, INNER, 1, REPUTATION_PAGE.rule.colour)
    body.add([shade, scene.add.image(0, 0, key).setOrigin(0, 0), title, this.fill, rule.setOrigin(0, 0)])
    details.bonuses.forEach((line, i) => this.addBonus(line, i))
    details.actions.forEach((line, i) => this.addAction(line, i))
    if (side === 'bad') {
      this.words(REPUTATION_WORDS.theftNote, CARD.pad + ACTION.wordsX, 0)
        .setY(REPUTATION_PAGE.noteTop)
        .setAlpha(REPUTATION_PAGE.noteAlpha)
    }
    this.drawFill(1)
  }

  setVisible(visible: boolean): void {
    this.body.setVisible(visible)
  }

  place(x: number, y: number, alpha: number): void {
    this.body.setPosition(x, y).setAlpha(alpha)
  }

  /** The bonus bars, `grown` (0 to 1) of the way to what the player has. */
  drawFill(grown: number): void {
    const { barWidth, barHeight } = BONUS
    this.fill.clear()
    for (const i of [0, 1]) {
      const y = this.barY(i)
      this.fill.fillStyle(REPUTATION_BAR.colours.rim).fillRect(CARD.pad, y, barWidth, barHeight)
      fillSegment(this.fill, CARD.pad + 2, y + 2, barWidth - 4, barHeight - 4, MENU.xpEmptyTones)
      const width = Math.round((barWidth - 4) * this.share * grown)
      if (width > 0) {
        fillSegment(this.fill, CARD.pad + 2, y + 2, width, barHeight - 4, REPUTATION_BAR.colours[this.side])
      }
    }
  }

  private barY(index: number): number {
    return BONUS.top + index * BONUS.step + BONUS.barTop
  }

  private addBonus({ icon, words, now, limit, most }: BonusLine, index: number): void {
    const { scene } = this
    const top = BONUS.top + index * BONUS.step
    this.body.add(addIcon(scene, CARD.pad + BONUS.icon / 2, top + BONUS.icon / 2, icon))
    this.words(words, CARD.pad + BONUS.wordsX, top + BONUS.icon / 2)
    const middle = this.barY(index) + BONUS.barHeight / 2
    // Cream with an outline reads on the fill and on the empty bar alike.
    const have = scene.add.bitmapText(0, 0, HUD_FONT_KEY, now)
    centreInkOn(have, CARD.pad + BONUS.barWidth / 2, middle)
    this.body.add(have)
    const left = this.number(most, middle, INNER_RIGHT)
    const word = this.words(limit, 0, middle)
    word.setX(left - BONUS.mostGap - word.width).setY(this.capitalsTop(word, middle))
  }

  private addAction({ icon, words, points }: PointsLine, index: number): void {
    const middle = ACTION.top + index * ACTION.step + ACTION.step / 2
    this.body.add(
      addIcon(this.scene, CARD.pad + ACTION.icon / 2, middle, icon).setDisplaySize(ACTION.icon, ACTION.icon),
    )
    this.words(words, CARD.pad + ACTION.wordsX, middle)
    this.number(points, middle, INNER_RIGHT, INK[this.side])
  }

  /** Where a small word's top goes so that its capitals, not an accent, have their middle at `middle`. */
  private capitalsTop(word: Phaser.GameObjects.BitmapText, middle: number): number {
    const { base, capHeight } = fontMetrics(this.scene, NAME_FONT_INFO_KEY)
    return Math.round(middle - word.originY - base + capHeight / 2)
  }

  /** Two rows of small capitals, their ink's middle at `middle` (0: placed by the caller). */
  private words(text: string, x: number, middle: number): Phaser.GameObjects.BitmapText {
    const words = this.scene.add.bitmapText(x, 0, NAME_FONT_KEY, text).setOrigin(0, 0)
    words.setLineSpacing(REPUTATION_PAGE.wordsSpacing)
    const ink = inkBox(words)
    if (ink) words.setY(Math.round(middle - (ink.top + ink.bottom) / 2))
    this.body.add(words)
    return words
  }

  /** A number whose ink ends at `right`; returns where its ink starts. */
  private number(text: string, middle: number, right: number, colour?: number): number {
    const number = this.scene.add.bitmapText(0, 0, LABEL_FONT_KEY, text).setOrigin(0, 0)
    if (colour !== undefined) number.setTintMode(Phaser.TintModes.FILL).setTint(colour)
    this.body.add(number)
    const ink = inkBox(number)
    if (!ink) return right
    number.setPosition(right - ink.right, Math.round(middle - (ink.top + ink.bottom) / 2))
    return right - (ink.right - ink.left)
  }
}
