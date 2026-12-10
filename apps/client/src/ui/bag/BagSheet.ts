import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { bagFrameScene, bagPaperScene, HUD_SCENE } from '../../constants/entryArt'
import { BAG_LAYER, BAG_SHEET, COIN_ICON, FEEL, LABEL_FONT_KEY, PAPER_LABEL, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { addScreenText } from '../paperSlice'

/** A folder tab: its icon always, its title (and an icon after it, a coin after a sum) only while open. */
export interface SheetTab {
  iconId: string
  title: string
  titleIcon?: string
}

/** What the sheet's owner draws on the paper. */
export interface SheetContent {
  /** Places the owner's objects with the grid's top left at (left, top), alpha for the motion's fade. */
  layout(left: number, top: number, alpha: number): void
  /** A tap on the paper, in coordinates from the grid's top left. */
  onTap(x: number, y: number): void
}

interface TabParts {
  /** The closed tab: the whole paper picture, its foot behind the frame. */
  paper: Phaser.GameObjects.NineSlice
  /** The open tab: the picture without its rounded foot, so its sides run straight into the sheet's paper. */
  openPaper: Phaser.GameObjects.NineSlice
  icon: Phaser.GameObjects.Image
  title: Phaser.GameObjects.BitmapText
  titleIcon: Phaser.GameObjects.Image
}

const ICON_SIZE = PAPER_LABEL.iconSize
/** The open tab's frame of the tab picture: all but its rounded foot. */
const OPEN_TAB_FRAME = 'aberta'
/** Phaser's name for a texture's whole picture. */
const WHOLE_FRAME = '__BASE'

/**
 * The bag sheet (critique 04, Bolsa): it rises out of the Bolsa's corner over a dimmed world. A wood frame with paper
 * inside, drawn for its row count; paper folder tabs on top (the open one in front of the frame, the others lower
 * and darker behind the frame); a round wood X on the frame's corner; a strip at the paper's foot that names what was
 * tapped. A tap on the dim, the X or the Bolsa button closes it.
 */
export class BagSheet {
  private readonly dim: Phaser.GameObjects.Rectangle
  private readonly frame: Phaser.GameObjects.Image
  private readonly paper: Phaser.GameObjects.Image
  private readonly footerLine: Phaser.GameObjects.Rectangle
  private readonly footerName: Phaser.GameObjects.BitmapText
  private readonly footerPrice: Phaser.GameObjects.BitmapText
  private readonly footerCoin: Phaser.GameObjects.Image
  private readonly emptyIcon: Phaser.GameObjects.Image
  private readonly emptyText: Phaser.GameObjects.BitmapText
  private empty?: { iconId: string; text: string }
  private readonly close: Phaser.GameObjects.Image
  private readonly closeIcon: Phaser.GameObjects.Image
  private readonly tabs: TabParts[] = []
  private shownTabs: readonly SheetTab[] = []
  private active = 0
  private content?: SheetContent
  private open = false
  /** The motion: how far below its place the sheet is, and its fade. */
  private offset = 0
  private alpha = 1
  /** The sheet's resting place: the frame's top left. */
  private place = { x: 0, y: 0 }

  constructor(
    private readonly scene: Phaser.Scene,
    /** Where the sheet rises from: the Bolsa button's right edge and top. */
    private readonly corner: () => { right: number; top: number },
    private readonly onTab: (index: number) => void,
    /** It starts to drop out (its sound), then it is gone (its owner hides what it drew on it). */
    private readonly onClose: () => void,
    private readonly onHidden: () => void,
  ) {
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor>(o: T) => o.setScrollFactor(0)
    this.dim = fixed(scene.add.rectangle(0, 0, 1, 1, BAG_SHEET.dim.colour, BAG_SHEET.dim.alpha))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + BAG_LAYER.dim)
    this.dim.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.hide())
    this.frame = fixed(scene.add.image(0, 0, bagFrameScene(BAG_SHEET_ROWS_FIRST)))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + BAG_LAYER.frame)
    this.paper = fixed(scene.add.image(0, 0, bagPaperScene(BAG_SHEET_ROWS_FIRST)))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + BAG_LAYER.paper)
    this.paper.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      const grid = this.gridOrigin()
      this.content?.onTap(pointer.x - grid.x, pointer.y - grid.y)
    })
    this.footerLine = fixed(scene.add.rectangle(0, 0, 1, BAG_SHEET.footerLine.width, BAG_SHEET.footerLine.colour))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + BAG_LAYER.slot)
    this.footerName = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.footerPrice = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.footerCoin = fixed(scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, COIN_ICON)))
      .setOrigin(0, 0)
      .setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.emptyIcon = fixed(scene.add.image(0, 0, ICONS_KEY))
      .setScale(BAG_SHEET.empty.iconScale)
      .setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.emptyText = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + BAG_LAYER.icon)
    this.close = fixed(scene.add.image(0, 0, HUD_SCENE.closeButton)).setDepth(UI_DEPTH + BAG_LAYER.close)
    this.close.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.hide())
    this.closeIcon = fixed(scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, CLOSE_ICON))).setDepth(
      UI_DEPTH + BAG_LAYER.closeIcon,
    )
    this.setShown(false)
  }

  get isOpen(): boolean {
    return this.open
  }

  /** Open and done rising (scripted checks aim only at a still sheet). */
  get isSettled(): boolean {
    return this.open && this.offset === 0
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      gameObject === this.dim ||
      gameObject === this.paper ||
      gameObject === this.close ||
      this.tabs.some((tab) => tab.paper === gameObject || tab.openPaper === gameObject)
    )
  }

  tabCentre(index: number): { x: number; y: number } | null {
    const tab = this.tabs[index]
    const shown = index === this.active ? tab?.openPaper : tab?.paper
    if (!this.open || !shown?.visible) return null
    // The part above the frame's top edge, where the tab shows.
    return { x: shown.x + shown.width / 2, y: Math.round((shown.y + this.frame.y) / 2) }
  }

  /**
   * Shows (or redraws) the sheet with these tabs, `rows` of cells. Returns true when it was closed and now rises (the
   * owner pops its cells in).
   */
  show(tabs: readonly SheetTab[], active: number, rows: number, content: SheetContent): boolean {
    const opening = !this.open
    this.open = true
    this.shownTabs = tabs
    this.active = active
    this.content = content
    this.frame.setTexture(bagFrameScene(rows))
    this.paper.setTexture(bagPaperScene(rows))
    // The hit area was made at the first picture's size.
    ;(this.paper.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(this.paper.width, this.paper.height)
    this.writeTabs()
    const button = this.corner()
    this.place = {
      x: Math.round(button.right - this.frame.width),
      y: Math.round(button.top - BAG_SHEET.aboveButton - this.frame.height),
    }
    this.dim.setSize(this.scene.scale.width, this.scene.scale.height)
    ;(this.dim.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(
      this.scene.scale.width,
      this.scene.scale.height,
    )
    this.setShown(true)
    this.showEmpty()
    if (opening) this.rise()
    else this.layout()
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

  /** Names the item last tapped at the paper's foot, with its price when it has one. */
  setFooter(name: string, price?: number): void {
    this.footerName.setText(name)
    this.footerPrice.setText(price === undefined ? '' : String(price))
    this.footerCoin.setVisible(this.open && price !== undefined)
    this.layout()
  }

  /** Drops out and hides; the owner hears it at once (its sound, its cells). */
  hide(): void {
    if (!this.open) return
    this.open = false
    this.scene.tweens.killTweensOf(this)
    const { closeMs, dropTo } = BAG_SHEET.motion
    this.scene.tweens.add({
      targets: this,
      offset: dropTo,
      alpha: 0,
      duration: closeMs,
      ease: 'Quad.easeIn',
      onUpdate: () => this.layout(),
      onComplete: () => {
        this.setShown(false)
        this.onHidden()
      },
    })
    this.onClose()
  }

  private rise(): void {
    const { riseFrom, openMs } = BAG_SHEET.motion
    this.offset = riseFrom
    this.alpha = FEEL.popStartAlpha
    this.layout()
    this.scene.tweens.killTweensOf(this)
    this.scene.tweens.add({
      targets: this,
      offset: 0,
      alpha: 1,
      duration: openMs,
      ease: 'Back.easeOut',
      onUpdate: () => this.layout(),
      onComplete: () => this.layout(),
    })
  }

  private gridOrigin(): { x: number; y: number } {
    return { x: this.paper.x + BAG_SHEET.padding, y: this.paper.y + BAG_SHEET.padding }
  }

  /** Lays everything out at the motion's offset and fade. */
  private layout(): void {
    const x = this.place.x
    const y = Math.round(this.place.y + this.offset)
    const a = this.alpha
    const { footer, footerInset, tab } = BAG_SHEET
    this.dim.setAlpha(a)
    this.frame.setPosition(x, y).setAlpha(a)
    const border = BAG_SHEET.border
    this.paper.setPosition(x + border, y + border).setAlpha(a)
    // The open tab's foot covers the paper's top line, so tab and sheet are one piece of paper.
    const openTop = this.paper.y + 1 - this.openTabHeight()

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
      cursor += ICON_SIZE + tab.iconGap
      parts.title.setPosition(cursor, middle - Math.round(parts.title.height / 2)).setAlpha(a)
      cursor += parts.title.width + tab.iconGap
      parts.titleIcon.setPosition(cursor, middle - ICON_SIZE / 2).setAlpha(a)
      tabX += shown.width + tab.gap
    })

    this.close.setPosition(x + this.frame.width - border, y + border).setAlpha(a)
    this.closeIcon.setPosition(this.close.x, this.close.y).setAlpha(a)

    const footTop = this.paper.y + this.paper.height - BAG_SHEET.padding - footer
    this.footerLine
      .setPosition(this.paper.x + footerInset, footTop)
      .setSize(this.paper.width - footerInset * 2, BAG_SHEET.footerLine.width)
      .setAlpha(a)
    const textMiddle = footTop + Math.round(footer / 2) + BAG_SHEET.footerLine.width
    this.footerName
      .setPosition(this.paper.x + footerInset, textMiddle - Math.round(this.footerName.height / 2))
      .setAlpha(a)
    const right = this.paper.x + this.paper.width - footerInset
    this.footerCoin.setPosition(right - ICON_SIZE, textMiddle - ICON_SIZE / 2).setAlpha(a)
    this.footerPrice
      .setPosition(
        right - ICON_SIZE - PAPER_LABEL.iconGap - this.footerPrice.width,
        textMiddle - Math.round(this.footerPrice.height / 2),
      )
      .setAlpha(a)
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

  /** The empty view's icon and line, or the footer, as the view has items or not. */
  private showEmpty(): void {
    const empty = this.open && this.empty !== undefined
    this.emptyIcon.setVisible(empty)
    this.emptyText.setVisible(empty)
    this.footerLine.setVisible(this.open && !empty)
  }

  /** Sets every tab's parts: the open one wide with its title, the others an icon on darker paper. */
  private writeTabs(): void {
    while (this.tabs.length < this.shownTabs.length) this.tabs.push(this.makeTab(this.tabs.length))
    const { padX, iconGap } = BAG_SHEET.tab
    this.tabs.forEach((parts, i) => {
      const tab = this.shownTabs[i]
      const isOpen = i === this.active
      parts.paper.setVisible(tab !== undefined && !isOpen)
      parts.openPaper.setVisible(tab !== undefined && isOpen)
      parts.icon.setVisible(tab !== undefined)
      parts.title.setVisible(tab !== undefined && isOpen)
      parts.titleIcon.setVisible(tab?.titleIcon !== undefined && isOpen)
      if (!tab) return
      parts.icon.setFrame(iconFrame(this.scene, tab.iconId))
      parts.title.setText(isOpen ? tab.title : '')
      if (tab.titleIcon) parts.titleIcon.setFrame(iconFrame(this.scene, tab.titleIcon))
      let width = padX * 2 + ICON_SIZE
      if (isOpen) width += iconGap + parts.title.width
      if (isOpen && tab.titleIcon) width += iconGap + ICON_SIZE
      for (const paper of [parts.paper, parts.openPaper]) {
        paper.setSize(width, paper.height)
        ;(paper.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(width, paper.height)
      }
    })
  }

  private makeTab(index: number): TabParts {
    const { corner } = BAG_SHEET.tab
    const frame = this.scene.textures.getFrame(HUD_SCENE.sheetTab, WHOLE_FRAME)
    const paper = this.scene.add
      .nineslice(0, 0, HUD_SCENE.sheetTab, WHOLE_FRAME, frame.width, frame.height, corner, corner, 0, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.closedTab)
      .setTint(BAG_SHEET.tab.closedTint)
    paper.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (index !== this.active) this.onTab(index)
    })
    const openPaper = this.scene.add
      .nineslice(
        0,
        0,
        HUD_SCENE.sheetTab,
        this.ensureOpenTabFrame(),
        frame.width,
        this.openTabHeight(),
        corner,
        corner,
        0,
        0,
      )
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.openTab)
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

  /** The open tab's height: the tab picture without its rounded foot. */
  private openTabHeight(): number {
    // The whole picture's height (the texture's default frame may be the open tab's own frame once it is added).
    return this.scene.textures.get(HUD_SCENE.sheetTab).getSourceImage().height - BAG_SHEET.tab.footRows
  }

  /** Adds (once) the tab picture's frame without its foot, and returns its name. */
  private ensureOpenTabFrame(): string {
    const texture = this.scene.textures.get(HUD_SCENE.sheetTab)
    if (!texture.has(OPEN_TAB_FRAME)) {
      texture.add(OPEN_TAB_FRAME, 0, 0, 0, texture.getSourceImage().width, this.openTabHeight())
    }
    return OPEN_TAB_FRAME
  }

  private setShown(shown: boolean): void {
    for (const o of [this.dim, this.frame, this.paper, this.close, this.closeIcon, this.footerLine]) {
      o.setVisible(shown)
    }
    this.footerName.setVisible(shown)
    this.footerPrice.setVisible(shown)
    this.showEmpty()
    this.footerCoin.setVisible(shown && this.footerPrice.text !== '')
    this.tabs.forEach((parts, i) => {
      const tab = shown ? this.shownTabs[i] : undefined
      parts.paper.setVisible(tab !== undefined && i !== this.active)
      parts.openPaper.setVisible(tab !== undefined && i === this.active)
      parts.icon.setVisible(tab !== undefined)
      parts.title.setVisible(tab !== undefined && i === this.active)
      parts.titleIcon.setVisible(tab?.titleIcon !== undefined && i === this.active)
    })
    if (!shown) this.content = undefined
  }
}

/** The X on the close button. */
const CLOSE_ICON = 'fechar'
/** The sheet's first picture (any row count; `show` sets the one it needs). */
const BAG_SHEET_ROWS_FIRST = 3
