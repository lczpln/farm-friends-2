import Phaser from 'phaser'
import { MENU_SCENE } from '../../constants/entryArt'
import type { UNFRIEND_PAPER } from '../../constants/friends'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import type { IconPicture } from '../icons'
import { addScreenText } from '../paperSlice'
import { GameWindow } from '../window/GameWindow'
import { popIn, stopPop } from '../window/popIn'
import { CutPaper } from './CutPaper'
import { PlankButton } from './PlankButton'
import { RedButton } from './RedButton'

interface Middle {
  x: number
  y: number
}

/** Where the paper lies: the middle of what it asks over. */
export type AskPlace = () => Middle

type Size = { w: number; h: number }

export interface AskPaperLook extends Omit<typeof UNFRIEND_PAPER, 'width' | 'noButton' | 'yesButton'> {
  width: number
  noButton: Size
  yesButton: Size
}

export interface AskPaperOptions {
  look: AskPaperLook
  /** A picture over the words. */
  icon?: IconPicture
  lines: readonly string[]
  /** None on a paper that only tells: a tap beside it then answers yes. */
  no?: string
  yes: string
  /** The yes ends something: it wears the red plate. */
  ends?: boolean
  onNo?: () => void
  onYes: () => void
}

/**
 * A question on a small paper: a few centred lines, a plank for no and a plank (or the red plate) for yes. The screen
 * dims under it and takes no taps; a tap beside the paper is a no.
 */
export class AskPaper extends GameWindow {
  private readonly paper: CutPaper
  private readonly icon: Phaser.GameObjects.Image | undefined
  private readonly lines: Phaser.GameObjects.BitmapText[]
  private readonly no: PlankButton | undefined
  private readonly yes: PlankButton | RedButton
  private readonly answerNo: () => void
  private placeNow: AskPlace = () => ({ x: 0, y: 0 })

  constructor(
    scene: Phaser.Scene,
    private readonly options: AskPaperOptions,
  ) {
    const { look } = options
    const depth = UI_DEPTH + look.depth
    super(scene, { ...look.dim, depth })
    const answer = (then?: () => void) => () => {
      if (!this.isOpen) return
      this.hide()
      then?.()
    }
    const yes = answer(options.onYes)
    const no = options.no ? answer(options.onNo) : yes
    this.answerNo = no
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth + 1).takeTaps()
    if (options.icon)
      this.icon = scene.add
        .image(0, 0, options.icon.key, options.icon.frame)
        .setScrollFactor(0)
        .setDepth(depth + 2)
    this.lines = options.lines.map((text) =>
      addScreenText(scene, LABEL_FONT_KEY, text)
        .setTintMode(Phaser.TintModes.FILL)
        .setTint(look.ink)
        .setDepth(depth + 2),
    )
    if (options.no) this.no = new PlankButton(scene, { text: options.no }, look.noButton, depth + 2, no)
    this.yes = options.ends
      ? new RedButton(scene, options.yes, look.yesButton, depth + 2, yes)
      : new PlankButton(scene, { text: options.yes }, look.yesButton, depth + 2, yes)
    this.setVisible(false)
  }

  setLine(index: number, text: string): this {
    this.lines[index]!.setText(text)
    return this
  }

  ask(place: AskPlace): void {
    this.placeNow = place
    this.opened()
    this.layout(place())
    this.setVisible(true)
    this.backdrop?.fadeIn(FEEL.popMs)
    popIn(this.scene, this.drawn)
  }

  /** A tap beside it or Esc is a no. */
  close(): void {
    this.answerNo()
  }

  /** Goes without an answer. */
  hide(): void {
    this.closed()
    this.backdrop?.hide()
    this.setVisible(false)
  }

  fitScreen(): void {
    stopPop(this.scene, this.drawn)
    this.layout(this.placeNow())
  }

  /** Where a button is on the screen while the paper asks (scripted checks). */
  buttonCentre(which: 'no' | 'yes'): Middle | null {
    return (this.isOpen && this[which]?.centre()) || null
  }

  private layout(middle: Middle): void {
    const { width, padding, lineGap, rowGap, noButton, yesButton, buttonGap } = this.options.look
    const iconHeight = this.icon ? this.icon.height + lineGap : 0
    const textHeight = this.lines.reduce((sum, line) => sum + line.height + lineGap, -lineGap)
    const height = padding * 2 + iconHeight + textHeight + rowGap + yesButton.h
    const centreX = Math.round(middle.x)
    const top = Math.round(middle.y - height / 2)
    this.paper.place(Math.round(centreX - width / 2), top, width, height)
    let y = top + padding
    this.icon?.setPosition(centreX, y + this.icon.height / 2)
    y += iconHeight
    for (const line of this.lines) {
      line.setPosition(Math.round(centreX - line.width / 2), y)
      y += line.height + lineGap
    }
    const noWidth = this.no ? noButton.w + buttonGap : 0
    const left = centreX - (noWidth + yesButton.w) / 2
    const buttonsY = top + height - padding - yesButton.h / 2
    this.no?.setCentre(left + noButton.w / 2, buttonsY)
    this.yes.setCentre(left + noWidth + yesButton.w / 2, buttonsY)
  }

  private get drawn() {
    return [...this.paper.parts, ...this.words, ...(this.no ? [this.no.body] : []), this.yes.body]
  }

  private get words(): (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] {
    return this.icon ? [this.icon, ...this.lines] : this.lines
  }

  private setVisible(visible: boolean): void {
    this.paper.setVisible(visible)
    for (const part of this.words) part.setVisible(visible)
    this.no?.setVisible(visible)
    this.yes.setVisible(visible)
  }
}
