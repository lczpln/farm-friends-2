import Phaser from 'phaser'
import { itemInfo } from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { ICONS_KEY } from '../constants/entry'
import { BAG_SHEET_ART, bagFrameScene } from '../constants/entryArt'
import { BAG, BAG_LAYER, BAG_SHEET, BAG_SLOT, QUALITY_STAR_ICON, UI_DEPTH } from '../constants/ui'
import { BagButton } from './bag/BagButton'
import { BagSheet } from './bag/BagSheet'
import { iconFrame } from './icons'
import { CountBadge, ensurePressedSlotTexture } from './kit/pressedSlot'
import { pressFeel } from './kit/feel'

/** One cell of the panel: an item's icon, its quality stars and the text at its lower right (a count, a price). */
export interface BagEntry {
  itemId: string
  /** Quality stars (0 to 3), drawn as star icons on the cell's top left. */
  quality: number
  qty: number
  label: string
}

/** A page of the panel (a folder tab): its icon and title, what it lists and what a tap on a cell does. */
export interface BagView {
  /** The tab's icon, shown open or closed. */
  tabIcon: string
  title(): string
  /** An icon after the open tab's title (the coin after the box's sum). */
  titleIcon?: string
  emptyTitle: string
  entries(): readonly BagEntry[]
  /** The price the footer shows beside a tapped item's name (what it sells or costs for), if any. */
  priceOf?(entry: BagEntry): number | undefined
  /** A tap on a cell; `centre` is the cell's centre on the screen (where a flying icon starts). */
  onTap?(entry: BagEntry, centre: { x: number; y: number }): void
}

/** Plays a sound by its id (GameAudio). */
type PlaySound = (id: string) => void

interface Cell {
  icon: Phaser.GameObjects.Image
  slot: Phaser.GameObjects.Image
  stars: Phaser.GameObjects.Image[]
  count: CountBadge
  /** The cell's pop-in (0 to 1) while the sheet opens. */
  pop: { value: number }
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
  private entries: readonly BagEntry[] = []
  private views: readonly BagView[] = []
  private viewIndex = 0
  /** Cells with an item, and cells drawn (the empty slots after them fill the rows). */
  private shown = 0
  private slots = 0
  /** The grid's top left as last laid out, and the sheet's fade. */
  private grid = { left: 0, top: 0, alpha: 1 }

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
        for (const c of this.cells) this.setCellShown(c, false)
      },
    )
    this.button.layout()
    scene.scale.on(Phaser.Scale.Events.RESIZE, () => {
      this.button.layout()
      this.refresh()
    })
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  /** Whether a game object belongs to the bag (taps on it are not taps on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.button.owns(gameObject) || this.sheet.owns(gameObject)
  }

  /** The cells shown, in order (for scripted checks). */
  shownEntries(): readonly BagEntry[] {
    return this.isOpen ? this.entries.slice(0, this.shown) : []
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

  buttonCentre(): { x: number; y: number } {
    return this.button.centre
  }

  /** Something landed in the bag: the button hops and shows it has something new. */
  pulseButton(): void {
    if (this.isOpen) return
    this.button.hop()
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
    this.sheet.setFooter('')
    if (views === this.bagViews) this.button.seen()
    if (this.draw()) {
      this.play(SOUND.open)
      this.popCells()
    }
  }

  close(): void {
    this.sheet.hide()
  }

  private showTab(index: number): void {
    this.play(SOUND.tap)
    this.viewIndex = index
    this.sheet.setFooter('')
    this.draw()
    this.popCells()
  }

  /** Draws the open view; true when the sheet was closed and now rises. */
  private draw(): boolean {
    const view = this.views[this.viewIndex]
    if (!view) return false
    this.entries = view.entries()
    const { columns } = BAG
    const rows = Math.min(this.maxRows(), Math.max(BAG_SHEET_ART.minRows, Math.ceil(this.entries.length / columns)))
    this.slots = rows * columns
    this.shown = Math.min(this.entries.length, this.slots)
    while (this.cells.length < this.slots) this.cells.push(this.makeCell())
    this.cells.forEach((c, i) => {
      this.setCellShown(c, i < this.slots)
      const entry = i < this.shown ? this.entries[i] : undefined
      c.icon.setVisible(entry !== undefined)
      c.count.setVisible(entry !== undefined)
      c.stars.forEach((star, s) => star.setVisible(entry !== undefined && s < entry.quality))
      if (!entry) return
      c.icon.setFrame(iconFrame(this.scene, entry.itemId))
      c.count.setText(entry.label)
    })
    const tabs = this.views.map((v, i) => {
      const empty = i === this.viewIndex && this.entries.length === 0
      return {
        iconId: v.tabIcon,
        title: empty ? v.emptyTitle : v.title(),
        titleIcon: empty ? undefined : v.titleIcon,
      }
    })
    return this.sheet.show(tabs, this.viewIndex, rows, {
      layout: (left, top, alpha) => {
        this.grid = { left, top, alpha }
        for (let i = 0; i < this.slots; i++) this.placeCell(i)
      },
      onTap: (x, y) => this.onGridTap(x, y),
    })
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
    const scale = BAG_SHEET.motion.cellPopFrom + (1 - BAG_SHEET.motion.cellPopFrom) * pop
    c.slot
      .setPosition(x + cell / 2, y + cell / 2)
      .setScale(scale)
      .setAlpha(a)
    c.icon
      .setPosition(x + cell / 2 - BAG.iconLean, y + cell / 2 + BAG.iconDrop)
      .setScale(scale)
      .setAlpha(a)
    c.stars.forEach((star, s) => star.setPosition(x + BAG.starX + s * BAG.starStep, y + BAG.starY).setAlpha(a))
    c.count.placeBottomRight(x + cell - countInset, y + cell - countInset, a)
  }

  private onGridTap(x: number, y: number): void {
    const column = Math.floor(x / BAG.cell)
    const row = Math.floor(y / BAG.cell)
    if (column < 0 || column >= BAG.columns || row < 0) return
    const index = row * BAG.columns + column
    const entry = index < this.shown ? this.entries[index] : undefined
    const cell = this.cells[index]
    if (!entry || !cell) return
    pressFeel(this.scene, [cell.icon])
    const view = this.views[this.viewIndex]
    this.sheet.setFooter(itemInfo(entry.itemId)?.name ?? entry.itemId, view?.priceOf?.(entry))
    if (view?.onTap) view.onTap(entry, { x: cell.icon.x, y: cell.icon.y })
    else this.play(SOUND.tap)
  }

  private setCellShown(c: Cell, shown: boolean): void {
    c.slot.setVisible(shown)
    if (shown) return
    c.icon.setVisible(false)
    c.count.setVisible(false)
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
    const count = new CountBadge(this.scene, UI_DEPTH + BAG_LAYER.badge)
    return { slot, icon, stars, count, pop: { value: 1 } }
  }
}
