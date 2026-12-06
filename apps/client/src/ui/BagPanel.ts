import Phaser from 'phaser'
import { HUD_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { BAG, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { iconFrame } from './icons'
import { addPaperSlice, addScreenText } from './paperSlice'

/** One cell of the panel: an item's icon and the text at its lower right (a count, a price). */
export interface BagEntry {
  itemId: string
  quality: number
  qty: number
  label: string
}

/** A page of the panel (a tab): its title, what it lists and what a tap on a cell does. */
export interface BagView {
  title(): string
  emptyTitle: string
  entries(): readonly BagEntry[]
  onTap?(entry: BagEntry): void
}

interface Cell {
  icon: Phaser.GameObjects.Image
  count: Phaser.GameObjects.BitmapText
}

/**
 * The bag (Bolsa): a paper button at the bottom right opens a paper grid of item cells. The grid shows one view at a
 * time; the views' titles across the top are tabs (the bag and, until the village shop, the seed tab). The shipping
 * box opens the same panel with its own view. Cells are a fixed pool sized to fit the screen.
 */
export class BagPanel {
  private readonly button: Phaser.GameObjects.NineSlice
  private readonly buttonIcon: Phaser.GameObjects.Image
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly tabs: Phaser.GameObjects.BitmapText[] = []
  private readonly cells: Cell[] = []
  private entries: readonly BagEntry[] = []
  private views: readonly BagView[] = []
  private viewIndex = 0
  /** Where the open grid's first cell is, and how many cells show (screen px). */
  private grid = { left: 0, top: 0, shown: 0 }

  /** `bagViews` are the tabs the Bolsa button opens. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bagViews: readonly BagView[],
    private readonly onOpenChange: (open: boolean) => void,
  ) {
    this.button = addPaperSlice(scene, BAG.buttonSize, BAG.buttonSize)
    this.button.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.toggle())
    this.buttonIcon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, 'bolsa'))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 1)
    this.panel = addPaperSlice(scene, BAG.cell, BAG.cell, UI_DEPTH + 2)
    // One input target: a tap on the panel finds the tab or the cell under it.
    this.panel.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      this.onPanelTap(pointer.x, pointer.y)
    })
    this.hidePanel()
    this.layoutButton()
    scene.scale.on(Phaser.Scale.Events.RESIZE, () => {
      this.layoutButton()
      this.refresh()
    })
  }

  get isOpen(): boolean {
    return this.panel.visible
  }

  /** Whether a game object belongs to the bag (taps on it are not taps on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.button || gameObject === this.panel
  }

  /** The cells shown, in order (for scripted checks). */
  shownEntries(): readonly BagEntry[] {
    return this.isOpen ? this.entries : []
  }

  /** The open view's index among its tabs, or -1 when closed (for scripted checks). */
  get shownTab(): number {
    return this.isOpen ? this.viewIndex : -1
  }

  /** Centre of a cell or a tab on the screen (for scripted checks). */
  cellCentre(index: number): { x: number; y: number } | null {
    const icon = this.cells[index]?.icon
    return icon?.visible ? { x: icon.x, y: icon.y } : null
  }

  tabCentre(index: number): { x: number; y: number } | null {
    const tab = this.tabs[index]
    return tab?.visible ? { x: tab.x + tab.width / 2, y: tab.y + tab.height / 2 } : null
  }

  buttonCentre(): { x: number; y: number } {
    return { x: this.button.x + BAG.buttonSize / 2, y: this.button.y + BAG.buttonSize / 2 }
  }

  toggle(): void {
    if (this.isOpen) this.close()
    else this.open(this.bagViews)
  }

  /** Redraws the panel if open (after the bag changed). */
  refresh(): void {
    if (this.isOpen) this.draw()
  }

  /** Opens these views as tabs, showing the one at `index`. */
  open(views: readonly BagView[], index = 0): void {
    const wasOpen = this.isOpen
    this.views = views
    this.viewIndex = index
    this.draw()
    if (!wasOpen) this.onOpenChange(true)
  }

  private showTab(index: number): void {
    if (index === this.viewIndex) return
    this.viewIndex = index
    this.draw()
  }

  private draw(): void {
    const view = this.views[this.viewIndex]
    if (!view) return
    this.entries = view.entries()
    const { columns, cell, padding, titleHeight } = BAG
    const maxRows = Math.max(1, Math.floor((this.scene.scale.height - titleHeight - padding * 4) / cell) - 2)
    const shown = Math.min(this.entries.length, columns * maxRows)
    const rows = Math.max(1, Math.ceil(shown / columns))
    const tabsWidth = this.writeTabs()
    const width = padding * 2 + Math.max(columns * cell, tabsWidth)
    const height = padding * 2 + titleHeight + rows * cell
    const left = Math.round((this.scene.scale.width - width) / 2)
    const top = Math.round((this.scene.scale.height - height) / 2)
    this.panel.setSize(width, height).setPosition(left, top).setVisible(true)
    this.placeTabs(left + padding, top + padding)
    this.grid = { left: left + padding, top: top + padding + titleHeight, shown }
    while (this.cells.length < shown) this.cells.push(this.makeCell())
    this.cells.forEach((c, i) => {
      const entry = this.entries[i]
      const visible = i < shown && entry !== undefined
      c.icon.setVisible(visible)
      c.count.setVisible(visible)
      if (!visible) return
      const x = left + padding + (i % columns) * cell
      const y = top + padding + titleHeight + Math.floor(i / columns) * cell
      c.icon.setFrame(iconFrame(this.scene, entry.itemId)).setPosition(x + cell / 2, y + cell / 2)
      c.count.setText(entry.label)
      c.count.setPosition(x + cell - BAG.countInset - c.count.width, y + cell - BAG.countInset - c.count.height)
    })
  }

  /** The views' titles; the open one full strength, the others faded (tap one to show it). Returns the row's width. */
  private writeTabs(): number {
    while (this.tabs.length < this.views.length) this.tabs.push(this.makeTab())
    let width = 0
    this.tabs.forEach((tab, i) => {
      const view = this.views[i]
      tab.setVisible(view !== undefined)
      if (!view) return
      const active = i === this.viewIndex
      const empty = active && this.entries.length === 0
      tab.setText(empty ? view.emptyTitle : view.title()).setAlpha(active ? 1 : BAG.inactiveTabAlpha)
      width += (i > 0 ? BAG.tabGap : 0) + tab.width
    })
    return width
  }

  /** Lays the titles in a row from the panel's top left. */
  private placeTabs(left: number, top: number): void {
    let x = left
    for (const tab of this.tabs) {
      if (!tab.visible) continue
      tab.setPosition(x, top)
      x += tab.width + BAG.tabGap
    }
  }

  private makeTab(): Phaser.GameObjects.BitmapText {
    return addScreenText(this.scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + 3)
  }

  private onPanelTap(x: number, y: number): void {
    const tab = this.tabs.findIndex((t) => t.visible && t.getBounds().contains(x, y))
    if (tab >= 0) {
      this.showTab(tab)
      return
    }
    const { left, top, shown } = this.grid
    const column = Math.floor((x - left) / BAG.cell)
    const row = Math.floor((y - top) / BAG.cell)
    if (column < 0 || column >= BAG.columns || row < 0) return
    const index = row * BAG.columns + column
    const entry = index < shown ? this.entries[index] : undefined
    if (entry) this.views[this.viewIndex]?.onTap?.(entry)
  }

  close(): void {
    this.hidePanel()
    this.onOpenChange(false)
  }

  private hidePanel(): void {
    this.panel.setVisible(false)
    for (const tab of this.tabs) tab.setVisible(false)
    for (const c of this.cells) {
      c.icon.setVisible(false)
      c.count.setVisible(false)
    }
  }

  private makeCell(): Cell {
    const icon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 3)
    const count = this.scene.add
      .bitmapText(0, 0, HUD_FONT_KEY, '')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 4)
    return { icon, count }
  }

  private layoutButton(): void {
    const left = this.scene.scale.width - BAG.margin - BAG.buttonSize
    const top = this.scene.scale.height - BAG.margin - BAG.buttonSize
    this.button.setPosition(left, top)
    this.buttonIcon.setPosition(left + BAG.buttonSize / 2, top + BAG.buttonSize / 2)
  }
}
