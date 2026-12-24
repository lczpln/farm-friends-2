import Phaser from 'phaser'
import { reputationOf, type EpochMs, type PlayerDoc } from '@ff2/shared'
import { NAME_FONT_KEY } from '../../constants/entry'
import { MENU_LAYER } from '../../constants/hud'
import { REPUTATION_ICONS, REPUTATION_PAGE, REPUTATION_WORDS } from '../../constants/reputation'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { addIcon } from '../icons'
import { prefersReducedMotion } from '../kit/feel'
import { addScreenText } from '../paperSlice'
import { ReputationBar } from './ReputationBar'
import { ReputationCard } from './ReputationCard'
import { reputationDetails, tonight } from './reputationDetails'

const { bar: BAR, card: CARD, night: NIGHT, feel: FEEL } = REPUTATION_PAGE

/**
 * What the Profile's reputation bar opens (#685): the same bar at the page's top, a card under each of its ends (left
 * Malandro, right Gente Boa) and, at the foot, what the night does to the score.
 */
export class ReputationPage {
  private readonly bar: ReputationBar
  private readonly bad: ReputationCard
  private readonly good: ReputationCard
  private readonly moon: Phaser.GameObjects.Image
  private readonly nightWords: Phaser.GameObjects.BitmapText
  private readonly nightScore: Phaser.GameObjects.BitmapText
  /** The opening: how far under its place the bar still is, and how far in each card came (0 to 1). */
  private readonly motion = { barDrop: 0, bad: 1, good: 1 }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly width: number,
    /** Lays the sheet out again as the page moves. */
    private readonly relayout: () => void,
  ) {
    const depth = UI_DEPTH + MENU_LAYER.content
    this.bar = new ReputationBar(scene, true)
    this.bad = new ReputationCard(scene, 'bad')
    this.good = new ReputationCard(scene, 'good')
    this.moon = addIcon(scene, 0, 0, REPUTATION_ICONS.night).setScrollFactor(0).setDepth(depth)
    this.nightWords = addScreenText(scene, NAME_FONT_KEY, REPUTATION_WORDS.night)
      .setLineSpacing(REPUTATION_PAGE.wordsSpacing)
      .setDepth(depth)
    this.nightScore = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.tweens.killTweensOf(this.motion))
  }

  /** Reads the score again. */
  show(doc: PlayerDoc, now: EpochMs): void {
    const score = reputationOf(doc, now)
    const { bad, good } = reputationDetails(doc, now)
    this.bar.show(score)
    this.bad.show(bad, score < 0)
    this.good.show(good, score > 0)
    this.nightScore.setText(tonight(doc, now))
  }

  /** The bar comes up from `barDrop` px lower, where the Profile has it; the cards follow and their bars fill. */
  open(barDrop: number): void {
    const { motion, scene } = this
    scene.tweens.killTweensOf(motion)
    if (prefersReducedMotion()) return
    Object.assign(motion, { barDrop, bad: 0, good: 0 })
    const onUpdate = () => this.relayout()
    scene.tweens.add({ targets: motion, barDrop: 0, duration: FEEL.barMs, ease: 'Quad.easeOut', onUpdate })
    ;(['bad', 'good'] as const).forEach((side, i) => {
      this[side].drawFill(0)
      const delay = FEEL.cardDelayMs * (i + 1)
      scene.tweens.add({ targets: motion, [side]: 1, delay, duration: FEEL.cardMs, ease: 'Back.easeOut', onUpdate })
      scene.tweens.addCounter({
        from: 0,
        to: 1,
        delay: delay + FEEL.fillDelayMs,
        duration: FEEL.fillMs,
        ease: 'Quad.easeOut',
        onUpdate: (tween) => this[side].drawFill(tween.getValue() ?? 1),
      })
    })
  }

  setVisible(visible: boolean): void {
    this.bar.setVisible(visible)
    this.bad.setVisible(visible)
    this.good.setVisible(visible)
    for (const part of this.nightParts) part.setVisible(visible && this.nightScore.text !== '')
  }

  layout(left: number, top: number, alpha: number): void {
    const { motion } = this
    this.bar.layout(left, Math.round(top + motion.barDrop), this.width, alpha)
    const cardTop = top + BAR.height
    const side = (card: ReputationCard, x: number, came: number) =>
      card.place(x, Math.round(cardTop + (1 - came) * FEEL.cardRise), alpha * Math.min(1, came))
    side(this.bad, left, motion.bad)
    side(this.good, left + this.width - CARD.width, motion.good)
    const middle = cardTop + CARD.height + NIGHT.gap + NIGHT.height / 2
    const foot = alpha * Math.min(1, motion.good)
    this.moon.setPosition(left + this.moon.width / 2, middle)
    this.nightWords.setPosition(
      left + this.moon.width + NIGHT.gap,
      Math.round(middle - this.nightWords.height / 2),
    )
    this.nightScore.setPosition(left + this.width - this.nightScore.width, middle - this.nightScore.height / 2)
    for (const part of this.nightParts) part.setAlpha(foot)
  }

  private get nightParts() {
    return [this.moon, this.nightWords, this.nightScore]
  }
}
