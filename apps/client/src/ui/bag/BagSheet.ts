import Phaser from 'phaser'
import {
  ICONS_KEY,
  NAME_FONT_INFO_KEY,
  NAME_FONT_KEY,
  RECEIPT_FONT_INFO_KEY,
  RECEIPT_FONT_KEY,
} from '../../constants/entry'
import { bagFrameScene, bagPaperScene } from '../../constants/entryArt'
import {
  BAG_LAYER,
  BAG_SHEET,
  COIN_ICON,
  FOOTER_FEEL,
  LABEL_FONT_INFO_KEY,
  LABEL_FONT_KEY,
  PAPER_LABEL,
  UI_DEPTH,
} from '../../constants/ui'
import { hearDrags } from '../../input/tapsOnly'
import { changeFont, fontMetrics } from '../atelierFont'
import { iconFrame } from '../icons'
import { countUp, prefersReducedMotion } from '../kit/feel'
import { addReadySeal } from '../kit/queueMarks'
import { addTabPaper, tabTop } from '../kit/tabPaper'
import { WoodSheet } from '../kit/WoodSheet'
import { formatReis } from '../formatReis'
import { addScreenText } from '../paperSlice'
import type { FooterContent, ReceiptPart } from './footerDeal'

/** A folder tab always shows its icon. The title normally appears only while open. */
export interface SheetTab {
  iconId: string
  /** A texture shown instead of the icon. */
  picture?: string
  title: string
  titleIcon?: string
  keepTitle?: boolean
  /** A green check on its icon. */
  hasReady?: boolean
}

/** The wood frame's and the paper's screen-scene pictures. */
export interface SheetPictures {
  frame: string
  paper: string
  /** The footer's margin on the paper (screen px); the Bolsa's own when left out. */
  footerInset?: number
  /** A shop supplies its own receipt and centres the wider paper. */
  shop?: boolean
  /** Only the standalone desktop bag docks above its own button. */
  dockRight?: boolean
}

/** What the sheet's owner draws on the paper. */
export interface SheetContent {
  /** Places the owner's objects with the grid's top left at (left, top), alpha for the motion's fade. */
  layout(left: number, top: number, alpha: number): void
  /** A tap on the paper, in coordinates from the grid's top left. */
  onTap(x: number, y: number): void
  /** Pointer down on the paper (for long-press gestures). */
  onPointerDown?(x: number, y: number): void
  /** Pointer moved within the paper, e.g. a finger leaving the quantity control. */
  onPointerMove?(x: number, y: number): void
  /** Pointer left the paper or was cancelled. */
  onPointerCancel?(): void
}

interface TabParts {
  /** The closed tab: the whole paper picture, its foot behind the frame. */
  paper: Phaser.GameObjects.NineSlice
  /** The open tab: the picture without its rounded foot, so its sides run straight into the sheet's paper. */
  openPaper: Phaser.GameObjects.NineSlice
  icon: Phaser.GameObjects.Image
  title: Phaser.GameObjects.BitmapText
  titleIcon: Phaser.GameObjects.Image
  /** Made the first time the tab has something ready. */
  seal?: Phaser.GameObjects.Graphics
}

const ICON_SIZE = PAPER_LABEL.iconSize
/** The receipt's fonts: small dark digits and small dark capitals, in the name's ink. */
const RECEIPT_FONT: Record<ReceiptPart['kind'], { key: string; info: string }> = {
  digits: { key: RECEIPT_FONT_KEY, info: RECEIPT_FONT_INFO_KEY },
  word: { key: NAME_FONT_KEY, info: NAME_FONT_INFO_KEY },
}

/** One drawn piece of the receipt. */
interface ReceiptText {
  kind: ReceiptPart['kind']
  text: Phaser.GameObjects.BitmapText
}

/**
 * The bag sheet (critique 04, Bolsa): a wood sheet (kit/WoodSheet) that rises out of the Bolsa's corner over a dimmed
 * world, its frame and paper drawn for its row count; paper folder tabs on top (the open one in front of the frame, the others lower
 * and darker behind the frame); a round wood X on the frame's corner; a two-line strip at the paper's foot (#350): the
 * name of what was tapped, then the receipt on the left and the amount with its coin on the right, always in the same
 * spot, its number rolling in place. A tap on the dim, the X or the Bolsa button closes it.
 */
export class BagSheet {
  private readonly sheet: WoodSheet
  private readonly frame: Phaser.GameObjects.Image
  private readonly paper: Phaser.GameObjects.Image
  private readonly footerLine: Phaser.GameObjects.Rectangle
  private readonly footerName: Phaser.GameObjects.BitmapText
  private readonly footerAmount: Phaser.GameObjects.BitmapText
  private readonly footerCoin: Phaser.GameObjects.Image
  /** The receipt's pieces in use, then spare ones kept for the next receipt. */
  private receipt: ReceiptText[] = []
  private readonly spareReceipt: ReceiptText[] = []
  /** What the footer was last given. */
  private footerContent: FooterContent | undefined
  /** The amount shown now (it rolls to a new one), or none. */
  private amountShown: number | undefined
  private amountRoll?: Phaser.Tweens.Tween
  /** The motion's fade as last laid out (the rolling amount is placed again at it). */
  private footerAlpha = 1
  /** The footer's margin on the paper for the pictures shown. */
  private footerInset: number = BAG_SHEET.footerInset
  private readonly emptyIcon: Phaser.GameObjects.Image
  private readonly emptyText: Phaser.GameObjects.BitmapText
  private empty?: { iconId: string; text: string }
  private readonly tabs: TabParts[] = []
  private shownTabs: readonly SheetTab[] = []
  private active = 0
  private content?: SheetContent

  constructor(
    private readonly scene: Phaser.Scene,
    /** Where the sheet rises from: the Bolsa button's right edge and top. */
    private readonly corner: () => { right: number; top: number },
    private readonly onTab: (index: number) => void,
    /** It starts to drop out (its sound), then it is gone (its owner hides what it drew on it). */
    onClose: () => void,
    private readonly onHidden: () => void,
  ) {
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor>(o: T) => o.setScrollFactor(0)
    this.sheet = new WoodSheet(scene, {
      layers: BAG_LAYER,
      frameKey: bagFrameScene(BAG_SHEET_ROWS_FIRST),
      paperKey: bagPaperScene(BAG_SHEET_ROWS_FIRST),
      border: BAG_SHEET.border,
      from: 'below',
      layout: (x, y, alpha) => this.layout(x, y, alpha),
      onClose,
      onHidden: () => {
        this.setShown(false)
        this.onHidden()
      },
    })
    this.frame = this.sheet.frame
    this.paper = this.sheet.paper
    // A swipe turns the page: ShopInput tells it from a tap.
    hearDrags(this.paper)
    this.paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      const grid = this.gridOrigin()
      this.content?.onPointerDown?.(pointer.x - grid.x, pointer.y - grid.y)
    })
    this.paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || !this.content?.onPointerMove) return
      const grid = this.gridOrigin()
      this.content.onPointerMove(pointer.x - grid.x, pointer.y - grid.y)
    })
    this.paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () => {
      this.content?.onPointerCancel?.()
    })
    this.paper.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      const grid = this.gridOrigin()
      this.content?.onTap(pointer.x - grid.x, pointer.y - grid.y)
    })
    this.footerLine = fixed(scene.add.rectangle(0, 0, 1, BAG_SHEET.footerLine.width, BAG_SHEET.footerLine.colour))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + BAG_LAYER.slot)
    this.footerName = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.footerAmount = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.footerCoin = fixed(scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, COIN_ICON)))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.emptyIcon = fixed(scene.add.image(0, 0, ICONS_KEY))
      .setScale(BAG_SHEET.empty.iconScale)
      .setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.emptyText = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.setShown(false)
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  /** Closed and off the screen (scripted checks tap the ground only then). */
  get isGone(): boolean {
    return this.sheet.isGone
  }

  /** Open and done rising (scripted checks aim only at a still sheet). */
  get isSettled(): boolean {
    return this.sheet.isSettled
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      this.sheet.owns(gameObject) || this.tabs.some((tab) => tab.paper === gameObject || tab.openPaper === gameObject)
    )
  }

  /** The top of the tabs shown on the screen (the open one stands highest): what sits on the sheet sits above it. */
  get tabsTop(): number {
    const tops = this.tabs.flatMap((tab) => [tab.paper, tab.openPaper].filter((p) => p.visible).map((p) => p.y))
    return tops.length ? Math.min(...tops) : this.frame.y
  }

  /** The sheet's top on the screen with its tabs (and its middle): what opens above it keeps clear of them. */
  get top(): number {
    const tabTops = this.tabs.flatMap((tab) => [tab.paper, tab.openPaper].filter((p) => p.visible).map((p) => p.y))
    return Math.min(this.frame.y, ...tabTops)
  }

  /** The paper's size on the screen (a sheet's own content lays out on it). */
  get paperWidth(): number {
    return this.paper.width
  }

  get paperHeight(): number {
    return this.paper.height
  }

  get centreX(): number {
    return this.frame.x + this.frame.width / 2
  }

  tabIconCentre(index: number): { x: number; y: number } | null {
    const icon = this.tabs[index]?.icon
    return this.isOpen && icon?.visible ? { x: icon.x + ICON_SIZE / 2, y: icon.y + ICON_SIZE / 2 } : null
  }

  /** A tab's icon hops (its origin moves, so a layout meanwhile keeps its place). */
  hopTab(index: number): void {
    const icon = this.tabs[index]?.icon
    if (!icon || prefersReducedMotion()) return
    this.scene.tweens.killTweensOf(icon)
    const settle = () => icon.setOrigin(0, 0)
    settle()
    this.scene.tweens.add({
      targets: icon,
      originY: BAG_SHEET.tabHop.share,
      duration: BAG_SHEET.tabHop.ms,
      yoyo: true,
      ease: 'Quad.easeOut',
      onUpdate: () => icon.updateDisplayOrigin(),
      onComplete: settle,
    })
  }

  tabCentre(index: number): { x: number; y: number } | null {
    const tab = this.tabs[index]
    const shown = index === this.active ? tab?.openPaper : tab?.paper
    if (!this.isOpen || !shown?.visible) return null
    // The part above the frame's top edge, where the tab shows.
    return { x: shown.x + shown.width / 2, y: Math.round((shown.y + this.frame.y) / 2) }
  }

  /**
   * Shows (or redraws) the sheet with these tabs on these pictures (the bag's for its row count, or another sheet's
   * own: the carpentry, #273). Returns true when it was closed and now rises (the owner pops its content in).
   */
  show(tabs: readonly SheetTab[], active: number, pictures: SheetPictures, content: SheetContent): boolean {
    this.shownTabs = tabs
    this.active = active
    this.content = content
    this.sheet.setPictures(pictures.frame, pictures.paper)
    this.footerInset = pictures.footerInset ?? BAG_SHEET.footerInset
    this.writeTabs()
    const button = this.corner()
    const opening = this.sheet.show({
      x:
        pictures.shop && !pictures.dockRight
          ? (this.scene.scale.width - this.frame.width) / 2
          : button.right - this.frame.width,
      y: button.top - BAG_SHEET.aboveButton - this.frame.height,
    })
    this.setShown(true)
    if (pictures.shop) this.footerLine.setVisible(false)
    return opening
  }

  /** An empty view: its faded icon and one line in the paper's middle instead of the grid (undefined: the grid). */
  setEmpty(empty: { iconId: string; text: string } | undefined): void {
    this.empty = empty
    if (empty) {
      this.emptyIcon.setFrame(iconFrame(this.scene, empty.iconId))
      this.emptyText.setText(empty.text)
    }
    this.showEmpty()
  }

  /**
   * Names the selected item at the paper's foot, with its receipt and amount (undefined: an empty footer). A new
   * amount rolls from the one shown over `rollMs`; it shows at once when the footer had none, the sheet is closed, or
   * `rollMs` is 0.
   */
  setFooter(content: FooterContent | undefined, rollMs: number = FOOTER_FEEL.rollMs): void {
    this.footerContent = content
    changeFont(this.footerName, LABEL_FONT_KEY)
      .setLetterSpacing(0)
      .setText(content?.name ?? '')
    this.writeReceipt(content?.receipt ?? [])
    this.clearAmountTint()
    this.amountRoll?.stop()
    this.amountRoll = undefined
    const to = content?.amount
    if (to === undefined || this.amountShown === undefined || !this.isOpen || rollMs <= 0) {
      this.showAmount(to)
    } else if (to !== this.amountShown) {
      this.amountRoll = countUp(this.scene, this.amountShown, to, (value) => this.showAmount(value), {
        delayMs: 0,
        durationMs: rollMs,
      })
    }
    if (this.isOpen) this.layoutFooter()
  }

  /** What the footer shows (its amount may still be rolling to it). */
  get footer(): FooterContent | undefined {
    return this.footerContent
  }

  /** The footer coin's centre on the screen, while an amount shows (where a sale's coins leave from). */
  amountCentre(): { x: number; y: number } | null {
    if (!this.isOpen || !this.footerCoin.visible) return null
    return { x: this.footerCoin.x + ICON_SIZE / 2, y: this.footerCoin.y + ICON_SIZE / 2 }
  }

  /** Blinks the amount red and its coin reddish `count` times (each phase `phaseMs`, e.g. 2 x 120 ms for missing réis). */
  blinkFooterPrice(colour: number, coinTint: number, count: number, phaseMs: number): void {
    for (let i = 0; i < count; i++) {
      this.scene.time.delayedCall(i * phaseMs * 2, () => {
        // The dark number is filled red (a multiplied tint leaves it dark); the coin is only tinted, so it stays a coin.
        this.footerAmount.setTintMode(Phaser.TintModes.FILL).setTint(colour)
        this.footerCoin.setTint(coinTint)
      })
      this.scene.time.delayedCall(i * phaseMs * 2 + phaseMs, () => this.clearAmountTint())
    }
  }

  private clearAmountTint(): void {
    this.footerAmount.setTintMode(Phaser.TintModes.MULTIPLY).clearTint()
    this.footerCoin.clearTint()
  }

  /** Drops out and hides; the owner hears it at once (its sound, its cells). */
  hide(): void {
    this.sheet.hide()
  }

  private gridOrigin(): { x: number; y: number } {
    return { x: this.paper.x + BAG_SHEET.padding, y: this.paper.y + BAG_SHEET.padding }
  }

  /** Lays the tabs, the footer and the owner's grid out with the sheet's frame at (x, y), at the motion's fade. */
  private layout(x: number, y: number, a: number): void {
    const { tab } = BAG_SHEET
    // The open tab's foot covers the paper's top line, so tab and sheet are one piece of paper.
    const openTop = tabTop(this.scene, this.paper.y, true)

    let tabX = x + tab.firstX
    this.tabs.forEach((parts, i) => {
      if (i >= this.shownTabs.length) return
      const isOpen = i === this.active
      const top = openTop + (isOpen ? 0 : tab.closedDrop)
      const shown = isOpen ? parts.openPaper : parts.paper
      shown.setPosition(tabX, top).setAlpha(a)
      const middle = top + Math.round((y - openTop) / 2)
      let cursor = tabX + tab.padX
      parts.icon.setPosition(cursor, middle - ICON_SIZE / 2).setAlpha(a)
      parts.seal?.setPosition(cursor + tab.seal.x, middle + tab.seal.y).setAlpha(a)
      cursor += ICON_SIZE + tab.iconGap
      parts.title.setPosition(cursor, middle - Math.round(parts.title.height / 2)).setAlpha(a)
      cursor += parts.title.width + tab.iconGap
      parts.titleIcon.setPosition(cursor, middle - ICON_SIZE / 2).setAlpha(a)
      tabX += shown.width + tab.gap
    })

    this.footerAlpha = a
    this.layoutFooter()
    if (this.empty) {
      const { gap, iconAlpha, iconScale } = BAG_SHEET.empty
      const iconHeight = ICON_SIZE * iconScale
      const blockTop = this.paper.y + Math.round((this.paper.height - iconHeight - gap - this.emptyText.height) / 2)
      this.emptyIcon.setPosition(this.paper.x + this.paper.width / 2, blockTop + iconHeight / 2).setAlpha(a * iconAlpha)
      this.emptyText
        .setPosition(
          this.paper.x + Math.round((this.paper.width - this.emptyText.width) / 2),
          blockTop + iconHeight + gap,
        )
        .setAlpha(a)
    }
    const grid = this.gridOrigin()
    this.content?.layout(grid.x, grid.y, a)
  }

  /** The strip's top: under the grid, the paper's bottom margin below it. */
  private footerTop(): number {
    return this.paper.y + this.paper.height - BAG_SHEET.padding - BAG_SHEET.footer
  }

  /** The hairline, the name on line 1, and line 2: the receipt from the left, the amount and its coin at the right. */
  private layoutFooter(): void {
    const { footerNameBaseline, footerDealBaseline, receiptGap, receiptAlpha } = BAG_SHEET
    const { footerInset } = this
    const a = this.footerAlpha
    const footTop = this.footerTop()
    const left = this.paper.x + footerInset
    const right = this.paper.x + this.paper.width - footerInset
    this.footerLine
      .setPosition(left, footTop)
      .setSize(right - left, BAG_SHEET.footerLine.width)
      .setAlpha(a)
    const label = fontMetrics(this.scene, LABEL_FONT_INFO_KEY)
    const { base } = this.fitName(right - left)
    this.footerName.setPosition(left, footTop + footerNameBaseline - base).setAlpha(a)

    const dealBaseline = footTop + footerDealBaseline
    let cursor = left
    for (const part of this.receipt) {
      const { base } = fontMetrics(this.scene, RECEIPT_FONT[part.kind].info)
      part.text.setPosition(cursor, dealBaseline - base).setAlpha(a * receiptAlpha)
      cursor += part.text.width + receiptGap
    }
    const coinMiddle = dealBaseline - Math.round(label.capHeight / 2)
    this.footerCoin.setPosition(right - ICON_SIZE, coinMiddle - ICON_SIZE / 2).setAlpha(a)
    const amountRight = right - ICON_SIZE - PAPER_LABEL.iconGap
    this.footerAmount.setPosition(amountRight - this.footerAmount.width, dealBaseline - label.base).setAlpha(a)
  }

  /**
   * Keeps the complete name on the paper: its letters closer, and past that (Semente de feijão-de-corda, on the
   * narrower paper of a gift) in the small capitals at their own size, as squeezed letters blot. The font it stands in.
   */
  private fitName(room: number): ReturnType<typeof fontMetrics> {
    const small = RECEIPT_FONT.word
    if (this.footerName.width > room) this.footerName.setLetterSpacing(BAG_SHEET.tightSpacing)
    if (this.footerName.width > room)
      changeFont(this.footerName, small.key).setLetterSpacing(0).setText(this.footerName.text.toUpperCase())
    return fontMetrics(this.scene, this.footerName.font === small.key ? small.info : LABEL_FONT_INFO_KEY)
  }

  /** Shows this amount (none: no number, no coin) and keeps it at the right edge as its width changes. */
  private showAmount(amount: number | undefined): void {
    this.amountShown = amount
    this.footerAmount.setText(amount === undefined ? '' : formatReis(amount))
    this.footerCoin.setVisible(this.isOpen && amount !== undefined)
    if (this.isOpen) this.layoutFooter()
  }

  /** Sets the receipt's pieces, taking texts from the spares of their font and giving back the rest. */
  private writeReceipt(parts: readonly ReceiptPart[]): void {
    for (const part of this.receipt) part.text.setVisible(false)
    this.spareReceipt.push(...this.receipt)
    this.receipt = parts.map((part) => {
      const spare = this.spareReceipt.findIndex((r) => r.kind === part.kind)
      const piece =
        spare >= 0
          ? this.spareReceipt.splice(spare, 1)[0]!
          : {
              kind: part.kind,
              text: addScreenText(this.scene, RECEIPT_FONT[part.kind].key).setDepth(UI_DEPTH + BAG_LAYER.icon),
            }
      piece.text.setText(part.text).setVisible(this.isOpen)
      return piece
    })
  }

  /** The empty view's icon and line, or the footer, as the view has items or not. */
  private showEmpty(): void {
    const empty = this.isOpen && this.empty !== undefined
    this.emptyIcon.setVisible(empty)
    this.emptyText.setVisible(empty)
    this.footerLine.setVisible(this.isOpen && !empty)
  }

  /** Sets every tab's parts: the open one wide with its title, the others on darker paper. */
  private writeTabs(): void {
    while (this.tabs.length < this.shownTabs.length) this.tabs.push(this.makeTab(this.tabs.length))
    const { padX, iconGap } = BAG_SHEET.tab
    this.tabs.forEach((parts, i) => {
      const tab = this.shownTabs[i]
      const isOpen = i === this.active
      parts.paper.setVisible(tab !== undefined && !isOpen)
      parts.openPaper.setVisible(tab !== undefined && isOpen)
      parts.icon.setVisible(tab !== undefined)
      const showTitle = tab !== undefined && (isOpen || tab.keepTitle === true)
      parts.title.setVisible(showTitle)
      parts.titleIcon.setVisible(tab?.titleIcon !== undefined && isOpen)
      if (tab?.hasReady)
        parts.seal ??= addReadySeal(this.scene, 0, 0)
          .setScrollFactor(0)
          .setDepth(UI_DEPTH + BAG_LAYER.close)
      parts.seal?.setVisible(tab?.hasReady === true)
      if (!tab) return
      if (tab.picture) parts.icon.setTexture(tab.picture)
      else parts.icon.setTexture(ICONS_KEY, iconFrame(this.scene, tab.iconId))
      parts.title.setText(showTitle ? tab.title : '')
      if (tab.titleIcon) parts.titleIcon.setFrame(iconFrame(this.scene, tab.titleIcon))
      let width = padX * 2 + ICON_SIZE
      if (showTitle) width += iconGap + parts.title.width
      if (isOpen && tab.titleIcon) width += iconGap + ICON_SIZE
      for (const paper of [parts.paper, parts.openPaper]) {
        paper.setSize(width, paper.height)
        ;(paper.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(width, paper.height)
      }
    })
  }

  private makeTab(index: number): TabParts {
    const paper = addTabPaper(this.scene, false).setDepth(UI_DEPTH + BAG_LAYER.closedTab)
    paper.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (index !== this.active) this.onTab(index)
    })
    const openPaper = addTabPaper(this.scene, true).setDepth(UI_DEPTH + BAG_LAYER.openTab)
    // The open tab takes taps too, so they never reach the ground under it.
    openPaper.setInteractive()
    const icon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.badge)
    const title = addScreenText(this.scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + BAG_LAYER.badge)
    const titleIcon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.badge)
    return { paper, openPaper, icon, title, titleIcon }
  }

  private setShown(shown: boolean): void {
    this.footerLine.setVisible(shown)
    this.footerName.setVisible(shown)
    this.footerAmount.setVisible(shown)
    for (const part of this.receipt) part.text.setVisible(shown)
    this.showEmpty()
    this.footerCoin.setVisible(shown && this.amountShown !== undefined)
    this.tabs.forEach((parts, i) => {
      const tab = shown ? this.shownTabs[i] : undefined
      parts.paper.setVisible(tab !== undefined && i !== this.active)
      parts.openPaper.setVisible(tab !== undefined && i === this.active)
      parts.icon.setVisible(tab !== undefined)
      parts.title.setVisible(tab !== undefined && (i === this.active || tab.keepTitle === true))
      parts.titleIcon.setVisible(tab?.titleIcon !== undefined && i === this.active)
      parts.seal?.setVisible(tab?.hasReady === true)
    })
    if (!shown) this.content = undefined
  }
}

/** The sheet's first picture (any row count; `show` sets the one it needs). */
const BAG_SHEET_ROWS_FIRST = 3
