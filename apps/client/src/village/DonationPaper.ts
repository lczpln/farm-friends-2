import { DONATION_AMOUNTS, villageGoalProgress, type DonationAmount } from '@ff2/shared'
import Phaser from 'phaser'
import { DONATION_LOOK, DONATION_TEXT } from '../constants/donation'
import { NOTICE_SCENE } from '../constants/entryArt'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { formatReis } from '../ui/formatReis'
import { CutPaper } from '../ui/kit/CutPaper'
import { countUp } from '../ui/kit/feel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { PaperButton } from '../ui/kit/PaperButton'
import { addScreenText } from '../ui/paperSlice'

/** What the paper shows: the village's total, the player's own and their purse. */
export interface DonationFigures {
  villageDonated: number
  given: number
  purse: number
}

/**
 * The chapel's donation paper (#174): a small parchment over the box with the village goal being filled
 * and its bar, what the player gave so far, and one button per amount (fainter when the purse is short). It only
 * draws; DonationBox decides what a press does.
 */
export class DonationPaper {
  private readonly paper: CutPaper
  private readonly goal: Phaser.GameObjects.BitmapText
  private readonly given: Phaser.GameObjects.BitmapText
  private readonly bar: Phaser.GameObjects.Graphics
  private readonly buttons: ReadonlyMap<DonationAmount, PaperButton>
  /** The village total the bar shows now (it rolls towards a new one). */
  private shownDonated = 0
  private rolling: Phaser.Tweens.Tween[] = []
  private open = false

  constructor(
    private readonly scene: Phaser.Scene,
    onChoose: (amount: DonationAmount) => void,
  ) {
    const depth = UI_DEPTH + DONATION_LOOK.depth
    this.paper = new CutPaper(scene, NOTICE_SCENE.strip, FEEL.toastCorner, depth)
    // The paper takes taps, so one on it never reaches the world under it.
    for (const part of this.paper.parts) part.setInteractive()
    this.goal = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1)
    this.given = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1)
    this.bar = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(depth + 1)
    this.buttons = new Map(
      DONATION_AMOUNTS.map((amount) => [
        amount,
        new PaperButton(scene, formatReis(amount), depth + 2, () => onChoose(amount)),
      ]),
    )
    this.setVisible(false)
  }

  get isOpen(): boolean {
    return this.open
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    if (!this.open) return false
    const onPaper = this.paper.parts.includes(gameObject as Phaser.GameObjects.Image)
    return onPaper || [...this.buttons.values()].some((button) => button.owns(gameObject))
  }

  /** Opens with its bottom middle at `at` (screen px), kept inside the screen and below `top`. */
  show(at: ScreenPoint, top: number, figures: DonationFigures): void {
    const { width, padding } = DONATION_LOOK
    this.stopRolling()
    this.shownDonated = figures.villageDonated
    // The texts first: the paper is as tall as its rows.
    this.refresh(figures)
    const height = this.contentHeight()
    const screenW = this.scene.scale.width
    const x = Math.round(Phaser.Math.Clamp(at.x - width / 2, padding, Math.max(padding, screenW - width - padding)))
    const y = Math.round(Math.max(top, at.y - height))
    this.paper.place(x, y, width, height)
    this.layout(x, y)
    this.open = true
    this.setVisible(true)
    this.pop()
  }

  hide(): void {
    this.open = false
    this.stopRolling()
    this.setVisible(false)
  }

  /** Shows new figures at once (a gift from someone else; the purse changed). */
  refresh(figures: DonationFigures): void {
    if (this.rolling.length === 0) this.shownDonated = figures.villageDonated
    this.drawGoal(this.shownDonated)
    this.given.setText(DONATION_TEXT.given(formatReis(figures.given)))
    this.centreText(this.given)
    for (const [amount, button] of this.buttons) button.setAlpha(figures.purse < amount ? DONATION_LOOK.shortAlpha : 1)
  }

  /** The bar and the player's total roll up to a donation's new figures (FEEL.countUpMs). */
  rollTo(figures: DonationFigures, givenBefore: number): void {
    this.stopRolling()
    this.rolling = [
      countUp(this.scene, this.shownDonated, figures.villageDonated, (value) => {
        this.shownDonated = value
        this.drawGoal(value)
      }),
      countUp(this.scene, givenBefore, figures.given, (value) => {
        this.given.setText(DONATION_TEXT.given(formatReis(value)))
        this.centreText(this.given)
      }),
    ]
    for (const [amount, button] of this.buttons) button.setAlpha(figures.purse < amount ? DONATION_LOOK.shortAlpha : 1)
  }

  /** Where a button is on the screen (scripted checks, and the shake of a refused one). */
  buttonCentre(amount: DonationAmount): ScreenPoint | undefined {
    const button = this.buttons.get(amount)
    return this.open && button ? button.centre : undefined
  }

  private stopRolling(): void {
    for (const tween of this.rolling) tween.stop()
    this.rolling = []
  }

  /** How tall the paper must be for its rows: goal, bar, the player's total, then the buttons. */
  private contentHeight(): number {
    const { padding, lineGap, bar, buttonGap } = DONATION_LOOK
    const rows = this.goal.height + bar.height + this.given.height + lineGap * 2
    const buttonHeight = [...this.buttons.values()][0]!.height
    return Math.ceil(padding * 2 + rows + buttonGap * 2 + buttonHeight)
  }

  /** The goal on top, then's name, its bar, the player's total, and the buttons in a row at the foot. */
  private layout(x: number, y: number): void {
    const { width, padding, lineGap, bar, buttonGap } = DONATION_LOOK
    const centreX = x + width / 2
    this.goal.setY(y + padding)
    this.bar.setPosition(x + padding, this.goal.y + this.goal.height + lineGap)
    this.given.setY(this.bar.y + bar.height + lineGap)
    this.centreText(this.goal)
    this.centreText(this.given)
    const buttons = [...this.buttons.values()]
    const rowWidth = buttons.reduce((sum, b) => sum + b.width, 0) + buttonGap * (buttons.length - 1)
    let left = centreX - rowWidth / 2
    const buttonY = this.given.y + this.given.height + buttonGap * 2 + buttons[0]!.height / 2
    for (const button of buttons) {
      button.setCentre(left + button.width / 2, buttonY)
      left += button.width + buttonGap
    }
  }

  /** The goal being filled and its bar, or the word that all is done (a full bar). */
  private drawGoal(donated: number): void {
    const { width, padding, bar, barColours } = DONATION_LOOK
    const progress = villageGoalProgress(donated)
    this.goal.setText(progress ? DONATION_TEXT.goal[progress.goal] : DONATION_TEXT.allDone)
    this.centreText(this.goal)
    const barWidth = width - padding * 2
    const share = progress ? progress.given / progress.needed : 1
    const fill = Math.round((barWidth - bar.border * 2) * share)
    this.bar
      .clear()
      .fillStyle(barColours.edge)
      .fillRect(0, 0, barWidth, bar.height)
      .fillStyle(barColours.track)
      .fillRect(bar.border, bar.border, barWidth - bar.border * 2, bar.height - bar.border * 2)
      .fillStyle(barColours.fill)
      .fillRect(bar.border, bar.border, fill, bar.height - bar.border * 2)
  }

  private centreText(text: Phaser.GameObjects.BitmapText): void {
    text.setX(Math.round(this.paper.x + this.paper.width / 2 - text.width / 2))
  }

  /** The paper rises a little as it fades in, like the other panels (FEEL.popOffset over FEEL.popMs). */
  private pop(): void {
    const parts = this.drawn()
    for (const part of parts) {
      const home = part.y
      part.setAlpha(0).setY(home + FEEL.popOffset)
      this.scene.tweens.add({ targets: part, y: home, alpha: 1, duration: FEEL.popMs, ease: 'Quad.easeOut' })
    }
  }

  private drawn(): readonly (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText | Phaser.GameObjects.Graphics)[] {
    return [...this.paper.parts, this.goal, this.given, this.bar]
  }

  private setVisible(visible: boolean): void {
    this.paper.setVisible(visible)
    for (const part of [this.goal, this.given, this.bar]) part.setVisible(visible)
    for (const button of this.buttons.values()) button.setVisible(visible)
  }
}
