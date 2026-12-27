import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { MENU_SCENE } from '../../constants/entryArt'
import type { UNFRIEND_PAPER } from '../../constants/friends'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { addScreenText } from '../paperSlice'
import { CutPaper } from './CutPaper'
import { PlankButton } from './PlankButton'
import { RedButton } from './RedButton'

/** Where the paper lies: the middle of what it asks over. */
interface Middle {
  x: number
  y: number
}

type Size = { w: number; h: number }

export interface AskPaperLook extends Omit<typeof UNFRIEND_PAPER, 'width' | 'noButton' | 'yesButton'> {
  width: number
  noButton: Size
  yesButton: Size
}

export interface AskPaperOptions {
  look: AskPaperLook
  /** A picture over the words. */
  icon?: string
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
export class AskPaper {
  private readonly shield: Phaser.GameObjects.Rectangle
  private readonly paper: CutPaper
  private readonly icon: Phaser.GameObjects.Image | undefined
  private readonly lines: Phaser.GameObjects.BitmapText[]
  private readonly no: PlankButton | undefined
  private readonly yes: PlankButton | RedButton
  private open = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: AskPaperOptions,
  ) {
    const { look } = options
    const depth = UI_DEPTH + look.depth
    const answer = (then?: () => void) => () => {
      if (!this.open) return
      this.hide()
      then?.()
    }
    const yes = answer(options.onYes)
    const no = options.no ? answer(options.onNo) : yes
    this.shield = scene.add
      .rectangle(0, 0, 1, 1, look.dim.colour)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, no)
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth + 1).takeTaps()
    if (options.icon)
      this.icon = scene.add
        .image(0, 0, ICONS_KEY, iconFrame(scene, options.icon))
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

  get isOpen(): boolean {
    return this.open
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      gameObject === this.shield ||
      this.paper.parts.includes(gameObject as Phaser.GameObjects.Image) ||
      this.no?.owns(gameObject) === true ||
      this.yes.owns(gameObject)
    )
  }

  setLine(index: number, text: string): this {
    this.lines[index]!.setText(text)
    return this
  }

  ask(middle: Middle): void {
    this.open = true
    this.layout(middle)
    this.setVisible(true)
    this.pop()
  }

  hide(): void {
    this.open = false
    this.setVisible(false)
  }

  /** Where a button is on the screen while the paper asks (scripted checks). */
  buttonCentre(which: 'no' | 'yes'): Middle | null {
    return (this.open && this[which]?.centre()) || null
  }

  private layout(middle: Middle): void {
    const { width, padding, lineGap, rowGap, noButton, yesButton, buttonGap } = this.options.look
    const iconHeight = this.icon ? this.icon.height + lineGap : 0
    const textHeight = this.lines.reduce((sum, line) => sum + line.height + lineGap, -lineGap)
    const height = padding * 2 + iconHeight + textHeight + rowGap + yesButton.h
    const centreX = Math.round(middle.x)
    const top = Math.round(middle.y - height / 2)
    this.shield.setSize(this.scene.scale.width, this.scene.scale.height)
    const area = this.shield.input?.hitArea as Phaser.Geom.Rectangle | undefined
    area?.setSize(this.shield.width, this.shield.height)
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

  /** The paper rises a little as it fades in, like the other panels, over the dim. */
  private pop(): void {
    const { tweens } = this.scene
    const parts = [...this.paper.parts, ...this.words, ...(this.no ? [this.no.body] : []), this.yes.body]
    tweens.killTweensOf([this.shield, ...parts])
    this.shield.setAlpha(0)
    tweens.add({ targets: this.shield, alpha: this.options.look.dim.alpha, duration: FEEL.popMs })
    for (const part of parts) {
      const home = part.y
      part.setAlpha(0).setY(home + FEEL.popOffset)
      tweens.add({ targets: part, y: home, alpha: 1, duration: FEEL.popMs, ease: 'Quad.easeOut' })
    }
  }

  private get words(): (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] {
    return this.icon ? [this.icon, ...this.lines] : this.lines
  }

  private setVisible(visible: boolean): void {
    this.shield.setVisible(visible)
    this.paper.setVisible(visible)
    for (const part of this.words) part.setVisible(visible)
    this.no?.setVisible(visible)
    this.yes.setVisible(visible)
  }
}
