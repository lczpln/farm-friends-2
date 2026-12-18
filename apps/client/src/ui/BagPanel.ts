import Phaser from 'phaser'
import { itemInfo } from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { COUNT_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { BAG_SHEET_ART, bagFrameScene, bagPaperScene } from '../constants/entryArt'
import {
  BAG,
  BAG_LAYER,
  BAG_SHEET,
  BAG_SLOT,
  FEEL,
  FOOTER_FEEL,
  LEVEL_PIP,
  QUALITY_STAR_ICON,
  UI_DEPTH,
} from '../constants/ui'
import { STALL_FEEL } from '../constants/village'
import { BagButton } from './bag/BagButton'
import { BagSheet } from './bag/BagSheet'
import { footerContent, type Deal, type FooterContent } from './bag/footerDeal'
import { iconFrame } from './icons'
import { CountBadge, type CountBadgeLook, ensurePressedSlotTexture } from './kit/pressedSlot'
import { pressFeel } from './kit/feel'
import { Pip } from './kit/Pip'

/** One cell of the panel: an item's icon, its quality stars and the text at its lower right (a count, a price). */
export interface BagEntry {
  itemId: string
  /** Quality stars (0 to 3), drawn as star icons on the cell's top left. */
  quality: number
  qty: number
  label: string
  /** A Nível the entry waits for (a forge tier, #170): a small medal with the number on the slot's top left. */
  level?: number
  /** Shown faded (a seed of the day sold out at the crate, #135): its slot and icon paler (BAG.dimmedAlpha) and its icon grey, the count stays readable. */
  dimmed?: boolean
}

/** A page of the panel (a folder tab): its icon and title, what it lists and what a tap on a cell does. */
export interface BagView {
  /** The tab's icon, shown open or closed. */
  tabIcon: string
  title(): string
  /** An icon after the open tab's title (the coin after the box's sum). */
  titleIcon?: string
  /** The line an empty view shows in the paper's middle, under its faded icon (the tab's unless `emptyIcon`). */
  emptyTitle: string
  emptyIcon?: string
  entries(): readonly BagEntry[]
  /** The name the footer shows for an item (default: the item's own name). */
  nameOf?(entry: BagEntry): string | undefined
  /**
   * What the next tap on a selected item moves, for the footer's receipt and amount (#350). Every view answers: the
   * receipt is never empty.
   */
  dealOf(entry: BagEntry): Deal
  /** How many a long press buys (a pack): the footer shows "qty X unit" and counts up to its total meanwhile. */
  longPressQty?(entry: BagEntry): number
  /** When true, the first tap on a slot selects it and a second tap on the selected slot invokes `onTap`. */
  selectToAct?: boolean
  /** A tap on a cell; `centre` is the cell's centre on the screen (where a flying icon starts). */
  onTap?(entry: BagEntry, centre: { x: number; y: number }): void
  /** A long press (400 ms) on a cell. */
  onLongPress?(entry: BagEntry, centre: { x: number; y: number }): void
  /**
   * Rows the grid keeps however few entries show (the Baú's two sides, #410: always their 20 slots, so moving stacks
   * one tap after another never shrinks the sheet under the finger).
   */
  minRows?: number
  /** A number on the tab's icon while it is closed (the Baú's two sides, #410: how many slots each uses). */
  tabBadge?(): string
  /** What the footer teaches while nothing is selected (the forge's Fundir tab: "2 DÃO 1 BARRA", #173). */
  idleFooter?(): { name: string; deal: Deal } | undefined
}

/** The bag's counts: small bare digits with their own dark outline, no block over the icon (Lucas 2026-12-10). */
const BAG_COUNT_LOOK: CountBadgeLook = { fontKey: COUNT_FONT_KEY }

/** Plays a sound by its id (GameAudio). */
type PlaySound = (id: string) => void

interface Cell {
  icon: Phaser.GameObjects.Image
  slot: Phaser.GameObjects.Image
  stars: Phaser.GameObjects.Image[]
  count: CountBadge
  /** The Nível the entry waits for, a small medal (only forge tiers have one), made the first time one shows. */
  level?: Pip
  /** The cell's pop-in (0 to 1) while the sheet opens. */
  pop: { value: number }
  /** The icon is drawn without colour (a sold-out seed). */
  greyed: boolean
}

/**
 * The bag (Bolsa, critique 04): the wood Bolsa button at the bottom right opens a sheet (`bag/BagSheet`) with one
 * view at a time; the views are its folder tabs (the bag and, until the village shop, the seed tab). The shipping box
 * opens the same sheet with its own views. The grid has 5 columns and its last rows are filled with empty slots, so
 * what the bag holds reads; a tapped item is named at the paper's foot. Cells are a pool, popped in one after another.
 */
export class BagPanel {
  private readonly button: BagButton
  private readonly sheet: BagSheet
  private readonly cells: Cell[] = []
  /** The lit rim around the selected slot. */
  private readonly selectionRim: Phaser.GameObjects.Rectangle
  /** The selected cell (named in the footer), or -1. */
  private selected = -1
  private entries: readonly BagEntry[] = []
  private views: readonly BagView[] = []
  private viewIndex = 0
  /** Cells with an item, and cells drawn (the empty slots after them fill the rows). */
  private shown = 0
  private slots = 0
  /** The grid's top left as last laid out, and the sheet's fade. */
  private grid = { left: 0, top: 0, alpha: 1 }
  private longPressTimer: Phaser.Time.TimerEvent | undefined
  private longPressFired = false
  /** A long press's pack on the selected cell, shown in the footer until the next short tap or selection. */
  private pack: { index: number; qty: number } | undefined

  /** `bagViews` are the tabs the Bolsa button opens. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bagViews: readonly BagView[],
    private readonly play: PlaySound,
  ) {
    this.button = new BagButton(scene, () => this.toggle())
    this.sheet = new BagSheet(
      scene,
      () => this.button.corner,
      (index) => this.showTab(index),
      () => this.play(SOUND.close),
      () => {
        this.cancelLongPress()
        for (const c of this.cells) this.setCellShown(c, false)
        this.selectionRim.setVisible(false)
      },
    )
    this.selectionRim = scene.add
      .rectangle(0, 0, 1, 1)
      .setStrokeStyle(BAG.selection.width * 2, BAG.selection.colour)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.selection)
      .setVisible(false)
    this.button.layout()
    const onResize = () => {
      this.button.layout()
      this.refresh()
    }
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, onResize))
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  /** The Bolsa button's right edge and top: another sheet (the carpentry, #273) rises from there too. */
  get buttonCorner(): { right: number; top: number } {
    return this.button.corner
  }

  /** Whether a game object belongs to the bag (taps on it are not taps on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.button.owns(gameObject) || this.sheet.owns(gameObject)
  }

  /** The cells shown, in order (for scripted checks). */
  shownEntries(): readonly BagEntry[] {
    return this.isOpen ? this.entries.slice(0, this.shown) : []
  }

  /** Whether this view is the one open now. */
  isShowing(view: BagView): boolean {
    return this.isOpen && this.views[this.viewIndex] === view
  }

  /** The open view's index among its tabs, or -1 when closed (for scripted checks). */
  get shownTab(): number {
    return this.isOpen ? this.viewIndex : -1
  }

  /** Centre of a cell or a tab on the screen, once the sheet stopped moving (for scripted checks). */
  cellCentre(index: number): { x: number; y: number } | null {
    if (!this.sheet.isSettled || index >= this.shown) return null
    const icon = this.cells[index]?.icon
    return icon?.visible ? { x: icon.x, y: icon.y } : null
  }

  tabCentre(index: number): { x: number; y: number } | null {
    return this.sheet.isSettled ? this.sheet.tabCentre(index) : null
  }

  /** The open sheet's top (tabs included) and middle on the screen: a paper over it opens above, clear of it. */
  get sheetTop(): number {
    return this.sheet.top
  }

  /** The top of the open sheet's tabs on the screen: a plank that belongs to the sheet sits just above it. */
  get tabsTop(): number {
    return this.sheet.tabsTop
  }

  get sheetCentreX(): number {
    return this.sheet.centreX
  }

  /** The Bolsa button's top edge on the screen: what floats over the world keeps above it. */
  get buttonTop(): number {
    return this.button.corner.top
  }

  buttonCentre(): { x: number; y: number } {
    return this.button.centre
  }

  /** Where things flying into the bag go in. */
  buttonMouth(): { x: number; y: number } {
    return this.button.mouth
  }

  /** Something landed in the bag: the button hops and shows it has something new. */
  pulseButton(): void {
    if (this.isOpen) return
    this.button.hop()
  }

  /** Something of the player's went back in (the tool in hand): the button hops, but nothing new is shown. */
  nudgeButton(): void {
    if (this.isOpen) return
    this.button.hop(false)
  }

  /** Something did not fit in the Bolsa (#410): the button shakes. */
  refuseFull(): void {
    this.button.refuseFull()
  }

  toggle(): void {
    this.play(SOUND.tap)
    if (this.isOpen) this.close()
    else this.open(this.bagViews)
  }

  /** Redraws the panel if open (after the bag changed). */
  refresh(): void {
    if (this.isOpen) this.draw()
  }

  /** Opens these views as tabs, showing the one at `index`. */
  open(views: readonly BagView[], index = 0): void {
    this.views = views
    this.viewIndex = index
    this.pack = undefined
    this.entries = []
    this.selected = this.firstSelection()
    if (views === this.bagViews) this.button.seen()
    if (this.draw()) {
      this.play(SOUND.open)
      this.popCells()
    }
  }

  close(): void {
    this.cancelLongPress()
    this.sheet.hide()
  }

  /** What the footer shows while open (for scripted checks). */
  footer(): FooterContent | undefined {
    return this.isOpen ? this.sheet.footer : undefined
  }

  /** The footer coin's centre on the screen while it shows an amount (a sale's coins leave from it). */
  footerCoinCentre(): { x: number; y: number } | null {
    return this.sheet.amountCentre()
  }

  /** A pack bought by a long press was refused: the footer goes back to one unit at once. */
  dropPack(): void {
    if (!this.pack) return
    this.pack = undefined
    if (this.isOpen) this.nameSelected(0)
  }

  /** Blinks the footer's amount and coin red twice (e.g. missing réis at Tia Lurdinha's stall). */
  blinkFooterPrice(): void {
    this.sheet.blinkFooterPrice(
      STALL_FEEL.priceBlinkColour,
      STALL_FEEL.coinBlinkTint,
      STALL_FEEL.priceBlinkCount,
      STALL_FEEL.priceBlinkMs,
    )
  }

  private showTab(index: number): void {
    this.cancelLongPress()
    this.play(SOUND.tap)
    this.viewIndex = index
    this.pack = undefined
    this.entries = []
    this.selected = this.firstSelection()
    this.draw()
    this.popCells()
  }

  /** The cell selected when a view opens: the first, unless a tap acts on a selected cell (then none, so the first tap
   * only selects, never buys or sells at once). */
  private firstSelection(): number {
    return this.views[this.viewIndex]?.selectToAct ? -1 : 0
  }

  /** Draws the open view; true when the sheet was closed and now rises. */
  private draw(): boolean {
    const view = this.views[this.viewIndex]
    if (!view) return false
    const selectedBefore = this.selected >= 0 ? this.entries[this.selected] : undefined
    this.entries = view.entries()
    this.keepSelection(view, selectedBefore)
    const { columns } = BAG
    // A view that keeps its rows shows its empty slots, not the faded icon and line of an empty view.
    const empty = this.entries.length === 0 && view.minRows === undefined
    const fewest = Math.max(BAG_SHEET_ART.minRows, view.minRows ?? 0)
    const rows = Math.min(this.maxRows(), Math.max(fewest, Math.ceil(this.entries.length / columns)))
    // An empty view shows no grid, only its faded icon and one line.
    this.slots = empty ? 0 : rows * columns
    this.shown = Math.min(this.entries.length, this.slots)
    this.selected = Math.min(this.selected, this.shown - 1)
    while (this.cells.length < this.slots) this.cells.push(this.makeCell())
    this.cells.forEach((c, i) => {
      this.setCellShown(c, i < this.slots)
      c.slot.setScale(1)
      const entry = i < this.shown ? this.entries[i] : undefined
      c.icon.setVisible(entry !== undefined)
      c.count.setVisible(entry !== undefined)
      c.stars.forEach((star, s) => star.setVisible(entry !== undefined && s < entry.quality))
      if (!entry) return
      c.icon.setFrame(iconFrame(this.scene, entry.itemId))
      this.setGreyed(c, entry.dimmed === true)
      c.count.setText(entry.label)
      if (entry.level !== undefined) this.levelPipOf(c).show(entry.level)
      else c.level?.hide()
    })
    const tabs = this.views.map((v, i) => ({
      iconId: v.tabIcon,
      title: v.title(),
      titleIcon: i === this.viewIndex && empty ? undefined : v.titleIcon,
      badge: v.tabBadge?.(),
    }))
    this.sheet.setEmpty(empty ? { iconId: view.emptyIcon ?? view.tabIcon, text: view.emptyTitle } : undefined)
    this.nameSelected()
    return this.sheet.show(
      tabs,
      this.viewIndex,
      { frame: bagFrameScene(rows), paper: bagPaperScene(rows) },
      {
        layout: (left, top, alpha) => {
          this.grid = { left, top, alpha }
          for (let i = 0; i < this.slots; i++) this.placeCell(i)
        },
        onTap: (x, y) => this.onGridTap(x, y),
        onPointerDown: (x, y) => this.onGridPointerDown(x, y),
        onPointerCancel: () => {
          this.cancelLongPress()
          this.longPressFired = false
        },
      },
    )
  }

  /**
   * After the entries changed, the selection follows its item. In a view where a tap acts on the selected cell, a
   * selection whose item is gone (a stack sold) is dropped, so the next tap never acts on another item.
   */
  private keepSelection(view: BagView, before: BagEntry | undefined): void {
    if (!before || this.selected < 0) return
    const same = (e: BagEntry) => e.itemId === before.itemId && e.quality === before.quality
    const now = this.entries.findIndex(same)
    if (now >= 0) this.selected = now
    else if (view.selectToAct) this.selected = -1
    if (this.pack) this.pack = now >= 0 ? { ...this.pack, index: now } : undefined
  }

  /** The most rows that fit between the HUD's top row and the Bolsa button. */
  private maxRows(): number {
    const room = this.button.corner.top - BAG_SHEET.aboveButton - BAG_SHEET.topClearance
    for (let rows = BAG_SHEET_ART.maxRows; rows > BAG_SHEET_ART.minRows; rows--) {
      if (this.scene.textures.getFrame(bagFrameScene(rows)).height <= room) return rows
    }
    return BAG_SHEET_ART.minRows
  }

  /** The cells pop in one after another (critique 04: 20 ms apart). */
  private popCells(): void {
    const { cascadeMs, cellPopMs } = BAG_SHEET.motion
    for (let i = 0; i < this.slots; i++) {
      const c = this.cells[i]!
      this.scene.tweens.killTweensOf(c.pop)
      c.pop.value = 0
      this.placeCell(i)
      this.scene.tweens.add({
        targets: c.pop,
        value: 1,
        delay: i * cascadeMs,
        duration: cellPopMs,
        ease: 'Back.easeOut',
        onUpdate: () => this.placeCell(i),
        onComplete: () => this.placeCell(i),
      })
    }
  }

  private placeCell(i: number): void {
    const c = this.cells[i]
    if (!c) return
    const { columns, cell, countInset } = BAG
    const { left, top, alpha } = this.grid
    const x = left + (i % columns) * cell
    const y = top + Math.floor(i / columns) * cell
    const pop = c.pop.value
    const a = alpha * Math.min(1, Math.max(0, pop))
    const selected = i === this.selected
    const scale =
      (BAG_SHEET.motion.cellPopFrom + (1 - BAG_SHEET.motion.cellPopFrom) * pop) * (selected ? BAG.selection.scale : 1)
    const middle = { x: x + cell / 2, y: y + cell / 2 }
    const entryAlpha = i < this.shown && this.entries[i]?.dimmed ? a * BAG.dimmedAlpha : a
    c.slot.setPosition(middle.x, middle.y).setScale(scale).setAlpha(entryAlpha)
    c.icon.setPosition(middle.x, middle.y).setScale(scale).setAlpha(entryAlpha)
    if (selected) {
      const side = c.slot.width * scale + BAG.selection.width * 2
      this.selectionRim.setPosition(middle.x, middle.y).setSize(side, side).setAlpha(a).setVisible(true)
    }
    c.stars.forEach((star, s) => star.setPosition(x + BAG.starX + s * BAG.starStep, y + BAG.starY).setAlpha(a))
    c.count.placeBottomRight(x + cell - countInset, y + cell - countInset, a)
    const pipMiddle = BAG.levelInset + LEVEL_PIP.size / 2
    c.level?.setPosition(x + pipMiddle, y + pipMiddle, a, i < this.shown)
  }

  private hitCell(x: number, y: number): { index: number; entry: BagEntry; cell: Cell } | undefined {
    const column = Math.floor(x / BAG.cell)
    const row = Math.floor(y / BAG.cell)
    if (column < 0 || column >= BAG.columns || row < 0) return undefined
    const index = row * BAG.columns + column
    const entry = index < this.shown ? this.entries[index] : undefined
    const cell = this.cells[index]
    return entry && cell ? { index, entry, cell } : undefined
  }

  private onGridPointerDown(x: number, y: number): void {
    this.cancelLongPress()
    const view = this.views[this.viewIndex]
    if (!view?.onLongPress) return
    const hit = this.hitCell(x, y)
    if (!hit) return
    this.longPressTimer = this.scene.time.delayedCall(STALL_FEEL.longPressMs, () => {
      this.longPressTimer = undefined
      this.longPressFired = true
      const before = this.selected
      this.selected = hit.index
      const qty = view.longPressQty?.(hit.entry)
      this.pack = qty !== undefined && qty > 0 ? { index: hit.index, qty } : undefined
      this.nameSelected(FEEL.countUpMs)
      if (before >= 0) this.placeCell(before)
      this.placeCell(hit.index)
      pressFeel(this.scene, [hit.cell.icon])
      view.onLongPress?.(hit.entry, { x: hit.cell.icon.x, y: hit.cell.icon.y })
    })
  }

  private cancelLongPress(): void {
    this.longPressTimer?.remove()
    this.longPressTimer = undefined
  }

  private onGridTap(x: number, y: number): void {
    this.cancelLongPress()
    if (this.longPressFired) {
      this.longPressFired = false
      return
    }
    const hit = this.hitCell(x, y)
    if (!hit) return
    const { index, entry, cell } = hit
    pressFeel(this.scene, [cell.icon])
    const view = this.views[this.viewIndex]
    const before = this.selected
    this.selected = index
    this.pack = undefined
    this.nameSelected()
    if (before >= 0) this.placeCell(before)
    this.placeCell(index)
    if (view?.selectToAct && before !== index) {
      this.play(SOUND.tap)
      return
    }
    if (view?.onTap) view.onTap(entry, { x: cell.icon.x, y: cell.icon.y })
    else this.play(SOUND.tap)
  }

  /**
   * The footer names the selected item with its receipt and amount (a long press's pack in place of one unit); the
   * amount rolls to the new one over `rollMs`. The rim shows only around a selected cell.
   */
  private nameSelected(rollMs: number = FOOTER_FEEL.rollMs): void {
    const entry = this.selected >= 0 ? this.entries[this.selected] : undefined
    const view = this.views[this.viewIndex]
    if (!entry || !view) {
      this.selectionRim.setVisible(false)
      const idle = view?.idleFooter?.()
      this.sheet.setFooter(idle ? footerContent(idle.name, idle.deal) : undefined)
      return
    }
    const name = view.nameOf?.(entry) ?? itemInfo(entry.itemId)?.name ?? entry.itemId
    let deal = view.dealOf(entry)
    if (this.pack?.index === this.selected && deal.kind === 'price') deal = { ...deal, qty: this.pack.qty }
    this.sheet.setFooter(footerContent(name, deal), rollMs)
  }

  /** A sold-out item keeps its shape but loses its colour, so it reads "there, but gone" (critic, #135). */
  private setGreyed(c: Cell, greyed: boolean): void {
    if (greyed === c.greyed) return
    c.greyed = greyed
    if (greyed) {
      if (!c.icon.filters) c.icon.enableFilters()
      c.icon.filters!.internal.addColorMatrix().colorMatrix.saturate(BAG.dimmedSaturate)
    } else c.icon.filters?.internal.clear()
  }

  private levelPipOf(c: Cell): Pip {
    c.level ??= new Pip(this.scene, LEVEL_PIP, UI_DEPTH + BAG_LAYER.badge, true)
    return c.level
  }

  private setCellShown(c: Cell, shown: boolean): void {
    c.slot.setVisible(shown)
    if (shown) return
    c.icon.setVisible(false)
    c.count.setVisible(false)
    c.level?.hide()
    for (const star of c.stars) star.setVisible(false)
  }

  private makeCell(): Cell {
    ensurePressedSlotTexture(this.scene, BAG_SLOT.key, BAG.cell - BAG_SLOT.inset * 2)
    const slot = this.scene.add
      .image(0, 0, BAG_SLOT.key)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.slot)
    const icon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + BAG_LAYER.icon)
    const stars = Array.from({ length: BAG.maxStars }, () =>
      this.scene.add
        .image(0, 0, ICONS_KEY, iconFrame(this.scene, QUALITY_STAR_ICON))
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + BAG_LAYER.badge),
    )
    const count = new CountBadge(this.scene, UI_DEPTH + BAG_LAYER.badge, BAG_COUNT_LOOK)
    return { slot, icon, stars, count, pop: { value: 1 }, greyed: false }
  }
}
