import Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { BAG, BAG_SLOT, LABEL_FONT_KEY, MODAL, QUALITY_STAR_ICON, UI_DEPTH } from '../constants/ui'
import { iconFrame } from './icons'
import { pressFeel, pulseFeel } from './kit/feel'
import { Modal } from './kit/Modal'
import { addPaperSlice } from './paperSlice'

/** One cell of the panel: an item's icon, its quality stars and the text at its lower right (a count, a price). */
export interface BagEntry {
  itemId: string
  /** Quality stars (0 to 3), drawn as star icons on the cell's top left. */
  quality: number
  qty: number
  label: string
}

/** A page of the panel (a tab): its title, what it lists and what a tap on a cell does. */
export interface BagView {
  title(): string
  /** An icon after the title (the coin after the box's sum). */
  titleIcon?: string
  emptyTitle: string
  entries(): readonly BagEntry[]
  /** A tap on a cell; `centre` is the cell's centre on the screen (where a flying icon starts). */
  onTap?(entry: BagEntry, centre: { x: number; y: number }): void
}

interface Cell {
  icon: Phaser.GameObjects.Image
  slot: Phaser.GameObjects.Image
  chip: Phaser.GameObjects.Rectangle
  stars: Phaser.GameObjects.Image[]
  count: Phaser.GameObjects.BitmapText
}

/**
 * The bag (Bolsa): a paper button at the bottom right opens a modal grid of item cells. The modal shows one view at a
 * time; the views' titles are its tabs (the bag and, until the village shop, the seed tab). The shipping box opens
 * the same panel with its own views. Cells are a fixed pool sized to fit the screen.
 */
export class BagPanel {
  private readonly button: Phaser.GameObjects.NineSlice
  private readonly buttonIcon: Phaser.GameObjects.Image
  private readonly modal: Modal
  private readonly cells: Cell[] = []
  private entries: readonly BagEntry[] = []
  private views: readonly BagView[] = []
  private viewIndex = 0
  private shown = 0

  /** `bagViews` are the tabs the Bolsa button opens. */
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bagViews: readonly BagView[],
    private readonly onOpenChange: (open: boolean) => void,
  ) {
    this.button = addPaperSlice(scene, BAG.buttonSize, BAG.buttonSize)
    this.button
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(scene, [this.buttonIcon]))
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.toggle())
    this.buttonIcon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, 'bolsa'))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 1)
    this.modal = new Modal(
      scene,
      (index) => this.showTab(index),
      () => {
        for (const c of this.cells) {
          c.icon.setVisible(false)
          c.slot.setVisible(false)
          c.chip.setVisible(false)
          c.count.setVisible(false)
          for (const star of c.stars) star.setVisible(false)
        }
        this.onOpenChange(false)
      },
    )
    this.layoutButton()
    scene.scale.on(Phaser.Scale.Events.RESIZE, () => {
      this.layoutButton()
      this.refresh()
    })
  }

  get isOpen(): boolean {
    return this.modal.isOpen
  }

  /** Whether a game object belongs to the bag (taps on it are not taps on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.button || this.modal.owns(gameObject)
  }

  /** The cells shown, in order (for scripted checks). */
  shownEntries(): readonly BagEntry[] {
    return this.isOpen ? this.entries.slice(0, this.shown) : []
  }

  /** The open view's index among its tabs, or -1 when closed (for scripted checks). */
  get shownTab(): number {
    return this.isOpen ? this.viewIndex : -1
  }

  /** Centre of a cell or a tab on the screen, once the panel stopped moving (for scripted checks). */
  cellCentre(index: number): { x: number; y: number } | null {
    if (!this.modal.isSettled) return null
    const icon = this.cells[index]?.icon
    return icon?.visible ? { x: icon.x, y: icon.y } : null
  }

  tabCentre(index: number): { x: number; y: number } | null {
    return this.modal.isSettled ? this.modal.tabCentre(index) : null
  }

  buttonCentre(): { x: number; y: number } {
    return { x: this.button.x + BAG.buttonSize / 2, y: this.button.y + BAG.buttonSize / 2 }
  }

  /** Something landed in the bag: the button swells. */
  pulseButton(): void {
    pulseFeel(this.scene, [this.buttonIcon])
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

  close(): void {
    this.modal.hide()
  }

  private showTab(index: number): void {
    this.viewIndex = index
    this.draw()
  }

  private draw(): void {
    const view = this.views[this.viewIndex]
    if (!view) return
    this.entries = view.entries()
    const { columns, cell } = BAG
    const { padding, titleHeight } = MODAL
    const maxRows = Math.max(1, Math.floor((this.scene.scale.height - titleHeight - padding * 4) / cell) - 2)
    this.shown = Math.min(this.entries.length, columns * maxRows)
    const rows = Math.max(1, Math.ceil(this.shown / columns))
    while (this.cells.length < this.shown) this.cells.push(this.makeCell())
    this.cells.forEach((c, i) => {
      const entry = this.entries[i]
      const visible = i < this.shown && entry !== undefined
      c.icon.setVisible(visible)
      c.slot.setVisible(visible)
      c.chip.setVisible(visible)
      c.count.setVisible(visible)
      c.stars.forEach((star, s) => star.setVisible(visible && s < entry.quality))
      if (!visible) return
      c.icon.setFrame(iconFrame(this.scene, entry.itemId))
      c.count.setText(entry.label)
    })
    const tabs = this.views.map((v, i) => {
      const empty = i === this.viewIndex && this.entries.length === 0
      return { title: empty ? v.emptyTitle : v.title(), iconId: empty ? undefined : v.titleIcon }
    })
    this.modal.show(tabs, this.viewIndex, {
      width: columns * cell,
      height: rows * cell,
      layout: (left, top, alpha) => this.placeCells(left, top, alpha),
      onTap: (x, y) => this.onGridTap(x, y),
    })
  }

  private placeCells(left: number, top: number, alpha: number): void {
    const { columns, cell, countInset } = BAG
    for (let i = 0; i < this.shown; i++) {
      const c = this.cells[i]!
      const x = left + (i % columns) * cell
      const y = top + Math.floor(i / columns) * cell
      c.slot.setPosition(x + BAG_SLOT.inset, y + BAG_SLOT.inset).setAlpha(alpha)
      c.icon.setPosition(x + cell / 2 - BAG.iconLean, y + cell / 2 + BAG.iconDrop).setAlpha(alpha)
      c.stars.forEach((star, s) => star.setPosition(x + BAG.starX + s * BAG.starStep, y + BAG.starY).setAlpha(alpha))
      const countX = x + cell - countInset - c.count.width
      const countY = y + cell - countInset - c.count.height
      c.count.setPosition(countX, countY).setAlpha(alpha)
      const pad = BAG_SLOT.chipPad
      c.chip
        .setPosition(countX - pad, countY - pad)
        .setSize(c.count.width + pad * 2, c.count.height + pad * 2)
        .setAlpha(alpha)
    }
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
    this.views[this.viewIndex]?.onTap?.(entry, { x: cell.icon.x, y: cell.icon.y })
  }

  private makeCell(): Cell {
    if (!this.scene.textures.exists(BAG_SLOT.key)) makeSlotTexture(this.scene)
    const slot = this.scene.add
      .image(0, 0, BAG_SLOT.key)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 2)
    const icon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 3)
    const stars = Array.from({ length: BAG.maxStars }, () =>
      this.scene.add
        .image(0, 0, ICONS_KEY, iconFrame(this.scene, QUALITY_STAR_ICON))
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + 4),
    )
    const chip = this.scene.add
      .rectangle(0, 0, 1, 1, BAG_SLOT.colours.light)
      .setStrokeStyle(BAG_SLOT.edge, BAG_SLOT.colours.shadow)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 4)
    // the count in the small label face, so it stays a corner tag over the icon (critique 01, round 2)
    const count = this.scene.add
      .bitmapText(0, 0, LABEL_FONT_KEY, '')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 5)
    return { slot, chip, icon, stars, count }
  }

  private layoutButton(): void {
    const left = this.scene.scale.width - BAG.margin - BAG.buttonSize
    const top = this.scene.scale.height - BAG.margin - BAG.buttonSize
    this.button.setPosition(left, top)
    this.buttonIcon.setPosition(left + BAG.buttonSize / 2, top + BAG.buttonSize / 2)
  }
}

/** The slot pressed into the paper, drawn once: fill, shadowed top and left edges, lit bottom and right edges. */
function makeSlotTexture(scene: Phaser.Scene): void {
  const size = BAG.cell - BAG_SLOT.inset * 2
  const { edge, colours } = BAG_SLOT
  const g = scene.make.graphics({}, false)
  g.fillStyle(colours.fill).fillRect(0, 0, size, size)
  g.fillStyle(colours.light)
    .fillRect(0, size - edge, size, edge)
    .fillRect(size - edge, 0, edge, size)
  g.fillStyle(colours.shadow).fillRect(0, 0, size, edge).fillRect(0, 0, edge, size)
  g.generateTexture(BAG_SLOT.key, size, size)
  g.destroy()
}
