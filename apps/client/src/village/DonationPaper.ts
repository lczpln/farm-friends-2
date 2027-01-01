import { DONATION_AMOUNTS, villageGoalProgress, type DonationAmount } from '@ff2/shared'
import Phaser from 'phaser'
import { DONATION_FEEL, DONATION_LOOK, DONATION_TEXT, GOLDEN_BOOK_ICON, GOLDEN_BOOK_LOOK } from '../constants/donation'
import { BUTTON_FONT_KEY } from '../constants/entry'
import { MENU_SCENE } from '../constants/entryArt'
import { COIN_ICON, FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { formatReis } from '../ui/formatReis'
import { CutPaper } from '../ui/kit/CutPaper'
import { countUp, type CountTiming } from '../ui/kit/feel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { PlankButton } from '../ui/kit/PlankButton'
import { addScreenText } from '../ui/paperSlice'
import { GameWindow } from '../ui/window/GameWindow'
import { popIn, stopPop } from '../ui/window/popIn'

/** What the paper shows: the village's total, the player's own and their purse. */
export interface DonationFigures {
  villageDonated: number
  given: number
  purse: number
}

/** Where a paper of the box goes: its bottom middle (screen px), and what it stays under. */
export type OverBox = () => { at: ScreenPoint; top: number }

/** One amount: a wood plank with a coin, its value under it. */
interface AmountButton {
  button: PlankButton
  value: Phaser.GameObjects.BitmapText
}

/**
 * The chapel's donation paper (#174): a parchment over the box with the village goal in ink, its bar and count, what
 * the player gave so far (fainter), and one wood coin button per amount (fainter when the purse is short). It only
 * draws; DonationBox decides what a press does.
 */
export class DonationPaper extends GameWindow {
  private readonly paper: CutPaper
  private readonly goal: Phaser.GameObjects.BitmapText
  /** The goal in the label face (still ink), when the large face is too wide for the paper. */
  private readonly smallGoal: Phaser.GameObjects.BitmapText
  private readonly count: Phaser.GameObjects.BitmapText
  private readonly given: Phaser.GameObjects.BitmapText
  private readonly bar: Phaser.GameObjects.Graphics
  private readonly amounts: ReadonlyMap<DonationAmount, AmountButton>
  /** Opens the chapel's Golden Book (#175). */
  private readonly bookButton: PlankButton
  /** The village total the bar shows now (it rolls towards a new one). */
  private shownDonated = 0
  private rolling: Phaser.Tweens.Tween[] = []
  private placeNow: OverBox = () => ({ at: { x: 0, y: 0 }, top: 0 })
  /** A short note shown in the player's total row (a name written in the Golden Book) until it runs out. */
  private note: Phaser.Time.TimerEvent | null = null
  private shownGiven = 0
  private goalFits = true

  constructor(
    scene: Phaser.Scene,
    onChoose: (amount: DonationAmount) => void,
    /** A roll crossed into the next goal (the one before is done). */
    private readonly onGoalReached: () => void,
    onOpenBook: () => void,
    private readonly onClose: () => void,
  ) {
    super(scene)
    const depth = UI_DEPTH + DONATION_LOOK.depth
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth)
    // The paper takes taps, so one on it never reaches the world under it.
    this.paper.takeTaps()
    this.goal = addScreenText(scene, BUTTON_FONT_KEY)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(DONATION_LOOK.ink)
      .setDepth(depth + 1)
    this.smallGoal = addScreenText(scene, LABEL_FONT_KEY)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(DONATION_LOOK.ink)
      .setDepth(depth + 1)
    this.count = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1)
    this.given = addScreenText(scene, LABEL_FONT_KEY)
      .setAlpha(DONATION_LOOK.hintAlpha)
      .setDepth(depth + 1)
    this.bar = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(depth + 1)
    this.amounts = new Map(
      DONATION_AMOUNTS.map((amount) => [
        amount,
        {
          button: new PlankButton(scene, COIN_ICON, DONATION_LOOK.button, depth + 2, () => onChoose(amount)),
          value: addScreenText(scene, LABEL_FONT_KEY, formatReis(amount)).setDepth(depth + 1),
        },
      ]),
    )
    this.bookButton = new PlankButton(scene, GOLDEN_BOOK_ICON, GOLDEN_BOOK_LOOK.openButton, depth + 2, onOpenBook)
    this.setVisible(false)
  }

  override owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    if (!this.isOpen) return false
    const onPaper = this.paper.parts.includes(gameObject as Phaser.GameObjects.Image)
    const onButton = [...this.amounts.values()].some(({ button }) => button.owns(gameObject))
    return onPaper || onButton || this.bookButton.owns(gameObject)
  }

  /** Opens over the box, kept inside the screen. */
  show(place: OverBox, figures: DonationFigures): void {
    this.placeNow = place
    this.stopRolling()
    this.shownDonated = figures.villageDonated
    // The texts first: the paper is as tall as its rows.
    this.refresh(figures)
    this.opened()
    this.takePlace()
    this.setVisible(true)
    popIn(this.scene, this.drawn, (part) => this.restAlpha(part))
  }

  close(): void {
    this.hide()
    this.onClose()
  }

  fitScreen(): void {
    stopPop(this.scene, this.drawn, (part) => this.restAlpha(part))
    this.takePlace()
  }

  private takePlace(): void {
    const { width, padding } = DONATION_LOOK
    const { at, top } = this.placeNow()
    const height = this.contentHeight()
    const screenW = this.scene.scale.width
    const x = Math.round(Phaser.Math.Clamp(at.x - width / 2, padding, Math.max(padding, screenW - width - padding)))
    const y = Math.round(Math.max(top, at.y - height))
    this.paper.place(x, y, width, height)
    this.layout(x, y)
  }

  /** Makes room for the Golden Book. */
  hide(): void {
    this.closed()
    this.note?.remove()
    this.note = null
    this.given.setAlpha(DONATION_LOOK.hintAlpha)
    this.stopRolling()
    this.setVisible(false)
  }

  /** Shows new figures at once (a gift from someone else; the purse changed); a roll in progress keeps its own. */
  refresh(figures: DonationFigures): void {
    this.dimShort(figures.purse)
    if (this.rolling.length > 0) return
    this.shownDonated = figures.villageDonated
    this.drawGoal(this.shownDonated)
    this.showGiven(figures.given)
  }

  /**
   * The bar, its count and the player's total roll up to a donation's new figures over `timing` (the coins' flight).
   * Crossing a goal's end pulses the goal and calls onGoalReached.
   */
  rollTo(figures: DonationFigures, givenBefore: number, timing: CountTiming): void {
    this.stopRolling()
    this.dimShort(figures.purse)
    this.showGiven(givenBefore)
    let goalNow = villageGoalProgress(this.shownDonated)?.goal
    this.rolling = [
      countUp(
        this.scene,
        this.shownDonated,
        figures.villageDonated,
        (value) => {
          this.shownDonated = value
          this.drawGoal(value)
          const goal = villageGoalProgress(value)?.goal
          if (goal === goalNow) return
          goalNow = goal
          this.celebrateGoal()
          this.onGoalReached()
        },
        timing,
      ),
      countUp(this.scene, givenBefore, figures.given, (value) => this.showGiven(value), timing),
    ]
  }

  /** Where the Golden Book's plank is on the screen (scripted checks). */
  bookButtonCentre(): ScreenPoint | undefined {
    return this.isOpen ? this.bookButton.centre() : undefined
  }

  /** Where a button is on the screen (scripted checks, and the shake of a refused one). */
  buttonCentre(amount: DonationAmount): ScreenPoint | undefined {
    const entry = this.amounts.get(amount)
    return this.isOpen && entry ? entry.button.centre() : undefined
  }

  private stopRolling(): void {
    for (const tween of this.rolling) tween.stop()
    this.rolling = []
  }

  private dimShort(purse: number): void {
    for (const [amount, { button, value }] of this.amounts) {
      const alpha = purse < amount ? DONATION_LOOK.shortAlpha : 1
      button.setAlpha(alpha)
      value.setAlpha(alpha)
    }
  }

  /**
   * Shows a note in the player's total row at full strength for `ms`, then the total again: news about this paper
   * reads on it, never under a toast over its top (critic, #175).
   */
  flashNote(text: string, ms: number): void {
    this.note?.remove()
    this.given.setText(text).setAlpha(1)
    this.centreText(this.given)
    this.swellCentred([this.given], DONATION_FEEL.noteSwell, 1)
    this.note = this.scene.time.delayedCall(ms, () => {
      this.note = null
      this.given.setAlpha(DONATION_LOOK.hintAlpha)
      this.showGiven(this.shownGiven)
    })
  }

  private showGiven(given: number): void {
    this.shownGiven = given
    if (this.note) return
    this.given.setText(DONATION_TEXT.given(formatReis(given)))
    this.centreText(this.given)
  }

  private buttonRowHeight(): number {
    const first = [...this.amounts.values()][0]!
    return first.button.height + DONATION_LOOK.valueGap + first.value.height
  }

  /** How tall the paper must be for its rows: goal, bar, count, the player's total, then the buttons. */
  private contentHeight(): number {
    const { padding, lineGap, bar, buttonGap } = DONATION_LOOK
    const rows = this.shownGoal().height + bar.height + this.count.height + this.given.height + lineGap * 3
    const book = buttonGap + GOLDEN_BOOK_LOOK.openButton.h
    return Math.ceil(padding * 2 + rows + buttonGap + this.buttonRowHeight() + book)
  }

  /** The goal on top, its bar and count, the player's total, and the buttons in a row at the foot. */
  private layout(x: number, y: number): void {
    const { width, padding, lineGap, bar, buttonGap, valueGap } = DONATION_LOOK
    const centreX = x + width / 2
    this.goal.setY(y + padding)
    this.smallGoal.setY(y + padding)
    const goal = this.shownGoal()
    this.bar.setPosition(x + padding, goal.y + goal.height + lineGap)
    this.count.setY(this.bar.y + bar.height + lineGap)
    this.given.setY(this.count.y + this.count.height + lineGap)
    for (const text of [this.goal, this.smallGoal, this.count, this.given]) this.centreText(text)
    const entries = [...this.amounts.values()]
    const { w, h } = DONATION_LOOK.button
    const rowWidth = w * entries.length + buttonGap * (entries.length - 1)
    const buttonY = this.given.y + this.given.height + buttonGap + h / 2
    entries.forEach(({ button, value }, i) => {
      const buttonX = centreX - rowWidth / 2 + w / 2 + i * (w + buttonGap)
      button.setCentre(buttonX, buttonY)
      value.setPosition(Math.round(buttonX - value.width / 2), Math.round(buttonY + h / 2 + valueGap))
    })
    const bookY = buttonY - h / 2 + this.buttonRowHeight() + buttonGap + GOLDEN_BOOK_LOOK.openButton.h / 2
    this.bookButton.setCentre(centreX, bookY)
  }

  /** The goal being filled (ink, in the label face when too wide), its bar and count, or the word that all is done. */
  private drawGoal(donated: number): void {
    const { width, padding, bar, barColours } = DONATION_LOOK
    const progress = villageGoalProgress(donated)
    const inner = width - padding * 2
    const goalName = progress ? DONATION_TEXT.goal[progress.goal] : DONATION_TEXT.allDone
    this.goal.setText(goalName)
    this.smallGoal.setText(goalName)
    this.goalFits = this.goal.width <= inner
    if (this.isOpen) this.showGoalFace()
    this.count.setText(progress ? DONATION_TEXT.count(formatReis(progress.given), formatReis(progress.needed)) : '')
    for (const text of [this.goal, this.smallGoal, this.count]) this.centreText(text)
    const share = progress ? progress.given / progress.needed : 1
    const slot = inner - bar.border * 2
    const fill = Math.round(slot * share)
    this.bar
      .clear()
      .fillStyle(barColours.edge)
      .fillRect(0, 0, inner, bar.height)
      .fillStyle(barColours.track)
      .fillRect(bar.border, bar.border, slot, bar.height - bar.border * 2)
      .fillStyle(barColours.fill)
      .fillRect(bar.border, bar.border, fill, bar.height - bar.border * 2)
      .fillStyle(barColours.shine)
      .fillRect(bar.border, bar.border, fill, bar.border)
  }

  /** A goal reached: the new goal and its count swell twice from their middle, the name flashing gold. */
  private celebrateGoal(): void {
    const { scale, swells, flash } = DONATION_FEEL.goalReached
    const goal = this.shownGoal()
    goal.setTint(flash)
    this.swellCentred([goal, this.count], scale, swells, () => goal.setTint(DONATION_LOOK.ink))
  }

  /** Texts swell from their middle (kept centred on the paper) `swells` times, then settle. */
  private swellCentred(
    texts: Phaser.GameObjects.BitmapText[],
    scale: number,
    swells: number,
    onDone: () => void = () => {},
  ): void {
    const { ms } = DONATION_FEEL.goalReached
    this.scene.tweens.killTweensOf(texts)
    this.scene.tweens.add({
      targets: texts,
      scale,
      duration: ms,
      yoyo: true,
      repeat: swells - 1,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        for (const text of texts) this.centreText(text)
      },
      onComplete: () => {
        for (const text of texts) this.centreText(text.setScale(1))
        onDone()
      },
    })
  }

  private shownGoal(): Phaser.GameObjects.BitmapText {
    return this.goalFits ? this.goal : this.smallGoal
  }

  private showGoalFace(): void {
    this.goal.setVisible(this.goalFits)
    this.smallGoal.setVisible(!this.goalFits)
  }

  private centreText(text: Phaser.GameObjects.BitmapText): void {
    text.setX(Math.round(this.paper.x + this.paper.width / 2 - text.width / 2))
  }

  private get drawn() {
    return [...this.paper.parts, this.goal, this.smallGoal, this.count, this.given, this.bar]
  }

  private restAlpha(part: unknown): number {
    return part === this.given && !this.note ? DONATION_LOOK.hintAlpha : 1
  }

  private setVisible(visible: boolean): void {
    this.paper.setVisible(visible)
    for (const part of [this.count, this.given, this.bar]) part.setVisible(visible)
    if (visible) this.showGoalFace()
    else for (const goal of [this.goal, this.smallGoal]) goal.setVisible(false)
    this.bookButton.setVisible(visible)
    for (const { button, value } of this.amounts.values()) {
      button.setVisible(visible)
      value.setVisible(visible)
    }
  }
}
