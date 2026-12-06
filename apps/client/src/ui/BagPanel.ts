import { CROPS, type ItemStack } from '@ff2/shared'
import Phaser from 'phaser'
import { HUD_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { BAG, HUD_TEXT, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { iconFrame } from './icons'
import { addPaperSlice, addScreenText } from './paperSlice'

/** Bag order: seeds first, then harvests, each in ladder order, better quality first. */
const LADDER_ORDER = new Map<string, number>(
  CROPS.flatMap((c, i) => [
    [c.seedId, i],
    [c.id, CROPS.length + i],
  ]),
)
const orderOf = (stack: ItemStack) => (LADDER_ORDER.get(stack.itemId) ?? Number.MAX_SAFE_INTEGER) * 10 - stack.quality

interface Cell {
  icon: Phaser.GameObjects.Image
  count: Phaser.GameObjects.BitmapText
  hit: Phaser.GameObjects.Zone
}

/**
 * The bag (Bolsa): a paper button at the bottom right opens a grid of what the player holds, icon and count, with
 * stars for quality. Cells are a fixed pool sized to fit the screen.
 */
export class BagPanel {
  private readonly button: Phaser.GameObjects.NineSlice
  private readonly buttonIcon: Phaser.GameObjects.Image
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly cells: Cell[] = []
  private stacks: ItemStack[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly inventory: () => readonly ItemStack[],
    private readonly onOpenChange: (open: boolean) => void,
    private readonly onItemTap: (stack: ItemStack) => void = () => {},
  ) {
    this.button = addPaperSlice(scene, BAG.buttonSize, BAG.buttonSize)
    this.button.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.toggle())
    this.buttonIcon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, 'bolsa'))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 1)
    this.panel = addPaperSlice(scene, BAG.cell, BAG.cell, UI_DEPTH + 2)
    this.panel.setInteractive()
    this.title = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + 3)
    this.hidePanel()
    this.layoutButton()
    scene.scale.on(Phaser.Scale.Events.RESIZE, () => {
      this.layoutButton()
      if (this.isOpen) this.open()
    })
  }

  get isOpen(): boolean {
    return this.panel.visible
  }

  /** Whether a game object belongs to the bag (taps on it are not taps on the ground). */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.button || gameObject === this.panel || this.cells.some((c) => c.hit === gameObject)
  }

  /** The stacks shown, in cell order (for scripted checks). */
  shownStacks(): readonly ItemStack[] {
    return this.isOpen ? this.stacks : []
  }

  buttonCentre(): { x: number; y: number } {
    return { x: this.button.x + BAG.buttonSize / 2, y: this.button.y + BAG.buttonSize / 2 }
  }

  toggle(): void {
    if (this.isOpen) this.close()
    else this.open()
  }

  /** Redraws the grid if open (after the bag changed). */
  refresh(): void {
    if (this.isOpen) this.open()
  }

  open(): void {
    this.stacks = [...this.inventory()].sort((a, b) => orderOf(a) - orderOf(b))
    const { columns, cell, padding, titleHeight } = BAG
    const maxRows = Math.max(1, Math.floor((this.scene.scale.height - titleHeight - padding * 4) / cell) - 2)
    const shown = Math.min(this.stacks.length, columns * maxRows)
    const rows = Math.max(1, Math.ceil(shown / columns))
    const width = padding * 2 + columns * cell
    const height = padding * 2 + titleHeight + rows * cell
    const left = Math.round((this.scene.scale.width - width) / 2)
    const top = Math.round((this.scene.scale.height - height) / 2)
    this.panel.setSize(width, height).setPosition(left, top).setVisible(true)
    this.title.setText(this.stacks.length === 0 ? HUD_TEXT.emptyBag : HUD_TEXT.bag)
    this.title.setPosition(left + padding, top + padding).setVisible(true)
    while (this.cells.length < shown) this.cells.push(this.makeCell(this.cells.length))
    this.cells.forEach((c, i) => {
      const stack = this.stacks[i]
      const visible = i < shown && stack !== undefined
      c.icon.setVisible(visible)
      c.count.setVisible(visible)
      c.hit.setVisible(visible)
      if (!visible) return
      const x = left + padding + (i % columns) * cell
      const y = top + padding + titleHeight + Math.floor(i / columns) * cell
      c.icon.setFrame(iconFrame(this.scene, stack.itemId)).setPosition(x + cell / 2, y + cell / 2)
      c.count.setText(`${stack.qty}${HUD_TEXT.star.repeat(stack.quality)}`)
      c.count.setPosition(x + cell - BAG.countInset - c.count.width, y + cell - BAG.countInset - c.count.height)
      c.hit.setPosition(x, y)
    })
    this.onOpenChange(true)
  }

  close(): void {
    this.hidePanel()
    this.onOpenChange(false)
  }

  private hidePanel(): void {
    this.panel.setVisible(false)
    this.title.setVisible(false)
    for (const c of this.cells) {
      c.icon.setVisible(false)
      c.count.setVisible(false)
      c.hit.setVisible(false)
    }
  }

  private makeCell(index: number): Cell {
    const icon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 3)
    const count = this.scene.add
      .bitmapText(0, 0, HUD_FONT_KEY, '')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 4)
    const hit = this.scene.add
      .zone(0, 0, BAG.cell, BAG.cell)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 5)
      .setInteractive()
    hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      const stack = this.stacks[index]
      if (stack) this.onItemTap(stack)
    })
    return { icon, count, hit }
  }

  private layoutButton(): void {
    const left = this.scene.scale.width - BAG.margin - BAG.buttonSize
    const top = this.scene.scale.height - BAG.margin - BAG.buttonSize
    this.button.setPosition(left, top)
    this.buttonIcon.setPosition(left + BAG.buttonSize / 2, top + BAG.buttonSize / 2)
  }
}
