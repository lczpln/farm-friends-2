import type { GoldenBookLine, GoldenBookReply } from '@ff2/shared'
import Phaser from 'phaser'
import {
  DONATION_LOOK,
  GOLDEN_BOOK_BACK_ICON,
  GOLDEN_BOOK_LOOK,
  GOLDEN_BOOK_PLACE_ICONS,
  GOLDEN_BOOK_TEXT,
  GOLDEN_BOOK_TIER_ICON,
} from '../constants/donation'
import { BUTTON_FONT_KEY, COUNT_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { MENU_SCENE } from '../constants/entryArt'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { iconFrame } from '../ui/icons'
import { CutPaper } from '../ui/kit/CutPaper'
import { WoodButton } from '../ui/kit/WoodButton'
import { addScreenText } from '../ui/paperSlice'
import { GameWindow } from '../ui/window/GameWindow'
import type { OverBox } from './DonationPaper'

/** What the book's page shows: the server's lines and, while the reader is not written, what they still need. */
export interface GoldenBookPage extends GoldenBookReply {
  /** Réis the reader still needs for the first tier (shown while their name is not written). */
  missingForFirst: number
  formatReis: (reis: number) => string
}

type Drawn = Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText | Phaser.GameObjects.Graphics

/**
 * The chapel's Golden Book (#175): a gold-warmed page where the donation paper stood. The title in ink, one row per
 * name (the first three wear a gold, silver and bronze medal, the rest their place; the tier is a star and its number),
 * the reader's row on a light band, and their place under the list, or what they still need to be written. The wood
 * arrow on the page's corner goes back to the donation paper.
 */
export class GoldenBookPaper extends GameWindow {
  private readonly paper: CutPaper
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly back: WoodButton
  /** Everything drawn for the open page (rows, band, the reader's line); rebuilt on every show. */
  private page: Drawn[] = []
  private shown: { place: OverBox; page: GoldenBookPage } | undefined

  constructor(
    scene: Phaser.Scene,
    onBack: () => void,
    private readonly onClose: () => void,
  ) {
    super(scene)
    const { width, padding, ink } = DONATION_LOOK
    this.paper = new CutPaper(scene, MENU_SCENE.paper, FEEL.toastCorner, this.depth(0))
    for (const part of this.paper.parts) part.setInteractive().setTint(GOLDEN_BOOK_LOOK.pageTint)
    this.back = new WoodButton(scene, GOLDEN_BOOK_BACK_ICON, this.depth(3), onBack)
    // The title in ink, in the button face when it fits between the corner arrow's halves, else in the label face.
    const room = width - (padding + this.back.size / 2) * 2
    const large = addScreenText(scene, BUTTON_FONT_KEY, GOLDEN_BOOK_TEXT.title)
    const fits = large.width <= room
    if (!fits) large.destroy()
    this.title = (fits ? large : addScreenText(scene, LABEL_FONT_KEY, GOLDEN_BOOK_TEXT.title))
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(ink)
      .setDepth(this.depth(2))
    this.setVisible(false)
  }

  override owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    if (!this.isOpen) return false
    return this.paper.parts.includes(gameObject as Phaser.GameObjects.Image) || this.back.owns(gameObject)
  }

  /** Opens over the box, kept inside the screen. */
  show(place: OverBox, page: GoldenBookPage): void {
    this.shown = { place, page }
    this.opened()
    this.fitScreen()
    this.setVisible(true)
  }

  close(): void {
    this.hide()
    this.onClose()
  }

  fitScreen(): void {
    if (this.shown) this.draw(this.shown.page, this.shown.place())
  }

  private draw(page: GoldenBookPage, { at, top }: ReturnType<OverBox>): void {
    const { width, padding, lineGap } = DONATION_LOOK
    const { rowHeight, rowGap, ownGap, backInset } = GOLDEN_BOOK_LOOK
    for (const drawn of this.page) drawn.destroy()
    this.page = []
    const rows = Math.max(1, page.lines.length)
    const height = Math.ceil(
      padding * 2 + this.title.height + lineGap + rows * (rowHeight + rowGap) - rowGap + ownGap + rowHeight,
    )
    const screenW = this.scene.scale.width
    const x = Math.round(Phaser.Math.Clamp(at.x - width / 2, padding, Math.max(padding, screenW - width - padding)))
    const y = Math.round(Math.max(top, at.y - height))
    this.paper.place(x, y, width, height)
    this.back.setCentre(x + backInset + this.back.size / 2, y + backInset + this.back.size / 2)
    this.title.setPosition(Math.round(x + width / 2 - this.title.width / 2), y + padding)

    let rowY = this.title.y + this.title.height + lineGap
    if (page.lines.length === 0) {
      this.page.push(this.centredText(GOLDEN_BOOK_TEXT.empty, x, rowY))
      rowY += rowHeight + rowGap
    }
    page.lines.forEach((line, i) => {
      const place = i + 1
      if (page.own?.place === place) this.drawOwnBand(x, rowY)
      this.drawRow(line, place, x, rowY)
      rowY += rowHeight + rowGap
    })
    this.drawOwnLine(page, x, rowY - rowGap + ownGap)
  }

  /** Back to the donation paper. */
  hide(): void {
    this.closed()
    this.setVisible(false)
  }

  /** One name: the place (a medal for the first three), the name cut to fit, the tier's number on a star on the right. */
  private drawRow(line: GoldenBookLine, place: number, x: number, rowY: number): void {
    const { width } = DONATION_LOOK
    const { rowHeight, cellGap, rowPadding } = GOLDEN_BOOK_LOOK
    const middle = rowY + rowHeight / 2
    const left = x + rowPadding
    const medal = GOLDEN_BOOK_PLACE_ICONS[place - 1]
    if (medal) this.page.push(this.icon(medal, left, middle))
    else this.page.push(this.textAt(GOLDEN_BOOK_TEXT.place(place), left + rowHeight / 2, middle, 0.5))
    const star = this.icon(GOLDEN_BOOK_TIER_ICON, x + width - rowPadding - rowHeight, middle)
    const tier = this.tierOn(line.tier, star)
    const name = this.textAt(line.name, left + rowHeight + cellGap, middle, 0)
    // A long name loses letters until it clears the star.
    let shown = line.name
    while (name.x + name.width > star.x - cellGap && shown.length > 1) {
      shown = shown.slice(0, -1)
      name.setText(`${shown}.`)
    }
    this.page.push(tier, star, name)
  }

  private drawOwnBand(x: number, rowY: number): void {
    const { width } = DONATION_LOOK
    const { rowHeight, ownBand, rowPadding: padding } = GOLDEN_BOOK_LOOK
    const band = this.scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(this.depth(1))
      .fillStyle(ownBand.colour, ownBand.alpha)
      .fillRect(x + padding - ownBand.inset, rowY, width - (padding - ownBand.inset) * 2, rowHeight)
    this.page.push(band)
  }

  /** Under the list: the reader's place and tier (star and number), or what they still need for the first tier. */
  private drawOwnLine(page: GoldenBookPage, x: number, lineY: number): void {
    const { width } = DONATION_LOOK
    const { rowHeight, cellGap } = GOLDEN_BOOK_LOOK
    if (!page.own) {
      this.page.push(this.centredText(GOLDEN_BOOK_TEXT.notYet(page.formatReis(page.missingForFirst)), x, lineY))
      return
    }
    const middle = lineY + rowHeight / 2
    const place = this.textAt(GOLDEN_BOOK_TEXT.own(page.own.place), 0, middle, 0)
    const rowWidth = place.width + cellGap + rowHeight
    const left = Math.round(x + width / 2 - rowWidth / 2)
    place.setX(left)
    const star = this.icon(GOLDEN_BOOK_TIER_ICON, left + place.width + cellGap, middle)
    const tier = this.tierOn(page.own.tier, star)
    this.page.push(place, star, tier)
  }

  /** A tier's number on its star, in the light count digits with their dark outline (they read on the gold). */
  private tierOn(tier: number, star: Phaser.GameObjects.Image): Phaser.GameObjects.BitmapText {
    const digits = addScreenText(this.scene, COUNT_FONT_KEY, GOLDEN_BOOK_TEXT.tier(tier)).setDepth(this.depth(3))
    // Centred by the glyphs' own box (the font's line box has room under them) on the star's body.
    const glyphs = digits.getTextBounds(true).local
    const body = star.y + GOLDEN_BOOK_LOOK.starDigitDrop
    return digits.setPosition(
      Math.round(star.x + star.width / 2 - glyphs.x - glyphs.width / 2),
      Math.round(body - glyphs.y - glyphs.height / 2),
    )
  }

  /** An icon with its left edge at `left`, centred on `middle`. */
  private icon(iconId: string, left: number, middle: number): Phaser.GameObjects.Image {
    return this.scene.add
      .image(Math.round(left), Math.round(middle), ICONS_KEY, iconFrame(this.scene, iconId))
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(this.depth(2))
  }

  /** A label-face text placed by `originX` (0 left, 0.5 middle, 1 right) at `atX`, centred on `middle`. */
  private textAt(text: string, atX: number, middle: number, originX: number): Phaser.GameObjects.BitmapText {
    const shown = addScreenText(this.scene, LABEL_FONT_KEY, text).setDepth(this.depth(2))
    return shown.setPosition(Math.round(atX - shown.width * originX), Math.round(middle - shown.height / 2))
  }

  private centredText(text: string, x: number, rowY: number): Phaser.GameObjects.BitmapText {
    return this.textAt(text, x + DONATION_LOOK.width / 2, rowY + GOLDEN_BOOK_LOOK.rowHeight / 2, 0.5)
  }

  /** Draw order over the world: the page, the reader's band, its ink and icons, a tier's number on its star, the arrow. */
  private depth(layer: number): number {
    return UI_DEPTH + DONATION_LOOK.depth + layer
  }

  private setVisible(visible: boolean): void {
    this.paper.setVisible(visible)
    this.back.setVisible(visible)
    this.title.setVisible(visible)
    for (const drawn of this.page) drawn.setVisible(visible)
  }
}
