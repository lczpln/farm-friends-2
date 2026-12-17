import type { GoldenBookReply } from '@ff2/shared'
import Phaser from 'phaser'
import { DONATION_LOOK, GOLDEN_BOOK_BACK_ICON, GOLDEN_BOOK_LOOK, GOLDEN_BOOK_TEXT } from '../constants/donation'
import { BUTTON_FONT_KEY } from '../constants/entry'
import { MENU_SCENE } from '../constants/entryArt'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { CutPaper } from '../ui/kit/CutPaper'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { WoodButton } from '../ui/kit/WoodButton'
import { addScreenText } from '../ui/paperSlice'

/** What the book's page shows: the server's lines and, while the reader is not written, what they still need. */
export interface GoldenBookPage extends GoldenBookReply {
  /** Réis the reader still needs for the first tier (shown while their name is not written). */
  missingForFirst: number
  formatReis: (reis: number) => string
}

/**
 * The chapel's Golden Book (#175): a parchment where the donation paper stood, the title in ink, the book's first lines
 * (highest tier first; the reader's own at full strength, the others a little fainter), and the reader's place under
 * them, or what they still need to be written. The wood arrow goes back to the donation paper.
 */
export class GoldenBookPaper {
  private readonly paper: CutPaper
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly back: WoodButton
  private readonly own: Phaser.GameObjects.BitmapText
  private lines: Phaser.GameObjects.BitmapText[] = []
  private open = false

  constructor(
    private readonly scene: Phaser.Scene,
    onBack: () => void,
  ) {
    const depth = UI_DEPTH + DONATION_LOOK.depth
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, depth)
    for (const part of this.paper.parts) part.setInteractive()
    this.back = new WoodButton(scene, GOLDEN_BOOK_BACK_ICON, depth + 2, onBack)
    // The title in ink, in the button face when it fits beside the back arrow, else in the label face.
    const room = DONATION_LOOK.width - DONATION_LOOK.padding * 2 - (this.back.size + GOLDEN_BOOK_LOOK.titleGap) * 2
    const large = addScreenText(scene, BUTTON_FONT_KEY, GOLDEN_BOOK_TEXT.title)
    const fits = large.width <= room
    if (!fits) large.destroy()
    this.title = (fits ? large : addScreenText(scene, LABEL_FONT_KEY, GOLDEN_BOOK_TEXT.title))
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(DONATION_LOOK.ink)
      .setDepth(depth + 1)
    this.own = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1)
    this.setVisible(false)
  }

  get isOpen(): boolean {
    return this.open
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    if (!this.open) return false
    return this.paper.parts.includes(gameObject as Phaser.GameObjects.Image) || this.back.owns(gameObject)
  }

  /** Opens with its bottom middle at `at` (screen px), kept inside the screen and below `top`. */
  show(at: ScreenPoint, top: number, page: GoldenBookPage): void {
    const { width, padding, lineGap: rowGap } = DONATION_LOOK
    const { lineGap, ownGap, otherAlpha } = GOLDEN_BOOK_LOOK
    for (const line of this.lines) line.destroy()
    const depth = UI_DEPTH + DONATION_LOOK.depth + 1
    const inner = width - padding * 2
    this.lines = page.lines.map((line, i) => {
      const mine = page.own !== null && page.own.place === i + 1
      const text = addScreenText(this.scene, LABEL_FONT_KEY)
        .setDepth(depth)
        .setAlpha(mine ? 1 : otherAlpha)
      // A long name loses letters until the line fits the paper.
      let name = line.name
      text.setText(GOLDEN_BOOK_TEXT.line(i + 1, name, line.tier))
      while (text.width > inner && name.length > 1) {
        name = name.slice(0, -1)
        text.setText(GOLDEN_BOOK_TEXT.line(i + 1, `${name}.`, line.tier))
      }
      return text
    })
    if (this.lines.length === 0) {
      this.lines = [
        addScreenText(this.scene, LABEL_FONT_KEY, GOLDEN_BOOK_TEXT.empty).setDepth(depth).setAlpha(otherAlpha),
      ]
    }
    this.own.setText(
      page.own
        ? GOLDEN_BOOK_TEXT.own(page.own.place, page.own.tier)
        : GOLDEN_BOOK_TEXT.notYet(page.formatReis(page.missingForFirst)),
    )
    const lineHeight = this.lines[0]!.height
    const height = Math.ceil(
      padding * 2 +
        Math.max(this.title.height, this.back.size) +
        rowGap +
        this.lines.length * (lineHeight + lineGap) +
        ownGap +
        this.own.height,
    )
    const screenW = this.scene.scale.width
    const x = Math.round(Phaser.Math.Clamp(at.x - width / 2, padding, Math.max(padding, screenW - width - padding)))
    const y = Math.round(Math.max(top, at.y - height))
    this.paper.place(x, y, width, height)
    const titleRow = Math.max(this.title.height, this.back.size)
    this.back.setCentre(x + padding + this.back.size / 2, y + padding + titleRow / 2)
    // Centred on the paper, but never under the back arrow.
    const titleLeft = Math.max(
      x + width / 2 - this.title.width / 2,
      x + padding + this.back.size + GOLDEN_BOOK_LOOK.titleGap,
    )
    this.title.setPosition(Math.round(titleLeft), Math.round(y + padding + (titleRow - this.title.height) / 2))
    let lineY = y + padding + titleRow + rowGap
    for (const line of this.lines) {
      const left = page.lines.length ? x + padding : Math.round(x + width / 2 - line.width / 2)
      line.setPosition(left, Math.round(lineY))
      lineY += lineHeight + lineGap
    }
    this.own.setPosition(Math.round(x + width / 2 - this.own.width / 2), Math.round(lineY + ownGap - lineGap))
    this.open = true
    this.setVisible(true)
  }

  hide(): void {
    this.open = false
    this.setVisible(false)
  }

  private setVisible(visible: boolean): void {
    this.paper.setVisible(visible)
    this.back.setVisible(visible)
    for (const text of [this.title, this.own, ...this.lines]) text.setVisible(visible)
  }
}
