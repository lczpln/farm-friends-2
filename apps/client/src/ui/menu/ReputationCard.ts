import Phaser from 'phaser'
import { BUTTON_FONT_INFO_KEY, BUTTON_FONT_KEY } from '../../constants/entry'
import { MENU, MENU_LAYER } from '../../constants/hud'
import { REPUTATION_BAR, REPUTATION_PAGE, REPUTATION_TEXT, REPUTATION_WORDS } from '../../constants/reputation'
import { LABEL_FONT_INFO_KEY, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { addIcon } from '../icons'
import { centreCapitalsOn } from '../textInk'
import { drawScoreTab, SCORE_TAB_RIM } from './scoreTab'
import { ensureReputationCard } from './reputationCardArt'
import type { BonusLine, PointsLine, ReputationSide, SideDetails } from './reputationDetails'

const { card: CARD, bonus: BONUS, action: ACTION, words: WORDS, ink: INK } = REPUTATION_PAGE
const SIDES = ['bad', 'good'] as const

/** The details page's card: a tab per side and, on the open one, what the side gives and what moves the score there. */
export class ReputationCard {
  private readonly body: Phaser.GameObjects.Container
  /** What a turn of the tabs slides in; the paper stays. */
  private readonly content: Phaser.GameObjects.Container

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly width: number,
  ) {
    this.content = scene.add.container(0, 0)
    this.body = scene.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + MENU_LAYER.content)
  }

  show(side: ReputationSide, details: SideDetails): void {
    const { scene, body, content, width } = this
    content.removeAll(true)
    body.remove(content)
    body.removeAll(true)
    const actionsTop = CARD.tab + BONUS.height
    const height = actionsTop + ACTION.rows * ACTION.row + ACTION.foot
    const key = ensureReputationCard(scene, side, width, height)
    const shade = scene.add.image(CARD.shade.x, CARD.shade.y, key).setOrigin(0, 0)
    shade.setTintMode(Phaser.TintModes.FILL).setTint(MENU.card.ink).setAlpha(CARD.shade.alpha)
    body.add([shade, scene.add.image(0, 0, key).setOrigin(0, 0)])
    SIDES.forEach((at, i) => this.addTab(at, i, at === side))
    body.add(content)
    details.bonuses.forEach((line, i) => this.addBonus(line, i, side, details.mine))
    details.actions.forEach((line, i) => this.addAction(line, actionsTop + i * ACTION.row, side))
  }

  setVisible(visible: boolean): void {
    this.body.setVisible(visible)
  }

  place(x: number, y: number, alpha: number): void {
    this.body.setPosition(x, y).setAlpha(alpha)
  }

  /** The content on its way in: `x` px off its place, at `alpha`. */
  slide(x: number, alpha: number): void {
    this.content.setX(Math.round(x)).setAlpha(alpha)
  }

  private addTab(side: ReputationSide, index: number, open: boolean): void {
    const name = this.scene.add.bitmapText(0, 0, LABEL_FONT_KEY, REPUTATION_TEXT.title[side])
    const middle = CARD.tab / 2 + (open ? 1 : CARD.closedDrop)
    centreCapitalsOn(name, LABEL_FONT_INFO_KEY, (this.width / 4) * (1 + 2 * index), middle)
    this.body.add(name)
  }

  private addBonus({ icon, words, amount }: BonusLine, index: number, side: ReputationSide, mine: boolean): void {
    const { scene } = this
    const x = Math.round(CARD.pad + ((this.width - 2 * CARD.pad) / 4) * (1 + 2 * index))
    const number = scene.add.bitmapText(0, 0, BUTTON_FONT_KEY, amount)
    number.setTintMode(Phaser.TintModes.FILL).setTint(INK[side])
    const middle = CARD.tab + BONUS.number
    centreCapitalsOn(number, BUTTON_FONT_INFO_KEY, x, middle)
    const word = this.words(words).setCenterAlign()
    centreCapitalsOn(word, LABEL_FONT_INFO_KEY, x, CARD.tab + BONUS.word)
    this.content.add([addIcon(scene, x, CARD.tab + BONUS.icon, icon), number, word])
    if (mine) return
    // "até" goes before the number, the two centred together.
    const upTo = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, REPUTATION_WORDS.upTo)
    const both = upTo.width + BONUS.upToGap + number.width
    centreCapitalsOn(number, BUTTON_FONT_INFO_KEY, x + (both - number.width) / 2, middle)
    centreCapitalsOn(upTo, LABEL_FONT_INFO_KEY, x - (both - upTo.width) / 2, middle)
    this.content.add(upTo)
  }

  private words(text: string): Phaser.GameObjects.BitmapText {
    return this.scene.add.bitmapText(0, 0, LABEL_FONT_KEY, text).setLineSpacing(WORDS.spacing)
  }

  private addAction({ icon, words, points }: PointsLine, top: number, side: ReputationSide): void {
    const { scene, width } = this
    const middle = top + ACTION.row / 2
    const rule = scene.add.rectangle(CARD.pad, top, width - 2 * CARD.pad, 1, REPUTATION_PAGE.rule).setOrigin(0, 0)
    const picture = addIcon(scene, 0, middle, icon)
    picture.setX(CARD.pad + picture.width / 2)
    const word = this.words(words)
    const rows = words.split('\n').length
    centreCapitalsOn(word, LABEL_FONT_INFO_KEY, 0, middle - ((rows - 1) * WORDS.step) / 2)
    word.setX(CARD.pad + picture.width + ACTION.wordsGap + word.width * word.originX)
    const number = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, points)
    number.setTintMode(Phaser.TintModes.FILL).setTint(INK[side])
    centreCapitalsOn(number, LABEL_FONT_INFO_KEY, 0, middle)
    // On the paper tab the score rides the bar with: these points move that number.
    const tab = scene.add.graphics()
    const tabWidth = number.width + 2 * REPUTATION_BAR.marker.padding
    const tabX = width - CARD.pad - SCORE_TAB_RIM - tabWidth
    drawScoreTab(tab, tabX, middle, tabWidth)
    number.setX(tabX + REPUTATION_BAR.marker.padding + number.width * number.originX)
    this.content.add([rule, picture, word, tab, number])
  }
}
