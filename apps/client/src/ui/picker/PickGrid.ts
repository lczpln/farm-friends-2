import Phaser from 'phaser'
import type { CharacterLook } from '@ff2/shared'
import { GARMENT_GRID, PICK_CELL, PICK_GRID, PICK_SCROLL } from '../../constants/characterPicker'
import { PickCell } from './PickCell'
import { clampScroll, pickLayout, scrollTo, withInset, type PickLayout } from './pickLayout'
import type { WearPictures } from './WearPictures'

export interface PickItem {
  label: string
  /** The character its picture shows. */
  look: CharacterLook
  /** The highest row of its picture (PictureShot.top). */
  top?: number
  chosen: boolean
}

export interface PickGridOptions {
  /** The paper's middle, the grid's top and the most it may take of the paper's height. */
  centreX: number
  top: number
  maxHeight: number
  /** The middle of each picture, over the character's foot. */
  focus: number
  /** The pictures leave the body out: only what the look wears. */
  withoutBody?: boolean
  onPick: (index: number) => void
}

/**
 * The one way the character screen offers pictures to pick from (hair, clothes, accessories): a grid,
 * which scrolls when it is taller than its room (drag, flick or wheel; Lucas 2026-12-23). Only the pictures in
 * view are drawn, so the wardrobe can grow without the screen getting slower.
 */
export class PickGrid {
  private readonly layout: PickLayout
  private readonly cells: PickCell[]
  private readonly left: number
  private readonly viewHeight: number
  private readonly handle?: Phaser.GameObjects.Rectangle
  private scroll = 0
  private glide?: Phaser.Tweens.Tween

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly pictures: WearPictures,
    private items: readonly PickItem[],
    private readonly options: PickGridOptions,
  ) {
    const layout = pickLayout(items.length, options.withoutBody ? GARMENT_GRID : PICK_GRID)
    this.layout = layout.height > options.maxHeight ? withInset(layout) : layout
    this.viewHeight = Math.min(this.layout.height, options.maxHeight)
    const barRoom = this.scrolls ? PICK_SCROLL.barGap + PICK_SCROLL.barWidth : 0
    this.left = Math.round(options.centreX - (this.layout.width + barRoom) / 2)
    this.cells = items.map((item, index) => {
      const box = this.layout.cells[index]!
      // a scrolling grid puts its cells in place itself (moveTo); the ones out of view wait at its top
      const placed = { ...box, x: this.left + box.x, y: options.top + (this.scrolls ? 0 : box.y) }
      return new PickCell(scene, placed, item.label, PICK_CELL.face, () => options.onPick(index))
    })
    if (this.scrolls) this.handle = this.addBar()
    this.addTouch()
    this.update(items)
    this.showChosen()
  }

  get bottom(): number {
    return this.options.top + this.viewHeight
  }

  private get scrolls(): boolean {
    return this.layout.height > this.viewHeight
  }

  /** The same items after a pick or a new colour: rims move at once, pictures change as they are drawn. */
  update(items: readonly PickItem[]): void {
    this.items = items
    items.forEach((item, index) => this.cells[index]?.setChosen(item.chosen))
    this.moveTo(this.scroll)
  }

  /** Scrolls the chosen item into view. */
  showChosen(): void {
    const chosen = this.items.findIndex((item) => item.chosen)
    const cell = this.layout.cells[chosen]
    if (cell && this.scrolls) this.moveTo(scrollTo(cell, this.scroll, this.viewHeight))
  }

  private moveTo(scroll: number): void {
    this.scroll = clampScroll(scroll, this.layout.height, this.viewHeight)
    this.cells.forEach((cell, index) => {
      const box = this.layout.cells[index]!
      const view = { top: this.options.top, height: this.viewHeight }
      if (this.scrolls) cell.showIn(view.top + box.y - this.scroll, view)
      if (!cell.live) return
      const { look, top } = this.items[index]!
      cell.showLook(this.pictures, look, { focus: this.options.focus, withoutBody: this.options.withoutBody, top })
    })
    if (this.handle) this.handle.y = this.options.top + Math.round((this.scroll / this.layout.height) * this.viewHeight)
  }

  private addBar(): Phaser.GameObjects.Rectangle {
    const { barWidth, barGap, barTrack, barHandle, edgeLine } = PICK_SCROLL
    const x = this.left + this.layout.width + barGap
    const bar = (height: number, colour: number) =>
      this.scene.add.rectangle(x, this.options.top, barWidth, height, colour).setOrigin(0, 0)
    for (const y of [this.options.top, this.bottom])
      this.scene.add.rectangle(this.left, y, this.layout.width, edgeLine, barTrack).setOrigin(0, 0)
    bar(this.viewHeight, barTrack)
    return bar(Math.round((this.viewHeight * this.viewHeight) / this.layout.height), barHandle)
  }

  /** One touch area over the grid: a tap picks the cell under it, a drag or the wheel scrolls. */
  private addTouch(): void {
    const { top } = this.options
    const input = this.scene.input
    const zone = this.scene.add
      .zone(this.left, top, this.layout.width, this.viewHeight)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
    let from: { id: number; y: number; scroll: number; dragging: boolean } | undefined
    let last = { y: 0, at: 0, speed: 0 }
    const move = (pointer: Phaser.Input.Pointer) => {
      if (!from || pointer.id !== from.id || !this.scrolls) return
      const moved = pointer.worldY - from.y
      if (Math.abs(moved) >= PICK_SCROLL.dragFrom) from.dragging = true
      const at = pointer.moveTime
      if (at > last.at) last = { y: pointer.worldY, at, speed: (pointer.worldY - last.y) / (at - last.at) }
      if (from.dragging) this.moveTo(from.scroll - moved)
    }
    const release = (pointer: Phaser.Input.Pointer, over?: unknown[]) => {
      if (!from || pointer.id !== from.id) return
      const { dragging } = from
      from = undefined
      const held = pointer.upTime - last.at > PICK_SCROLL.heldMs
      if (dragging && !held) this.flick(last.speed)
      if (dragging) return
      if (over?.includes(zone)) this.pickAt(pointer.worldX - this.left, pointer.worldY - top + this.scroll)
    }
    zone.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      this.glide?.stop()
      from = { id: pointer.id, y: pointer.worldY, scroll: this.scroll, dragging: false }
      last = { y: pointer.worldY, at: pointer.downTime, speed: 0 }
    })
    zone.on(Phaser.Input.Events.POINTER_WHEEL, (_: Phaser.Input.Pointer, _dx: number, dy: number) => {
      this.glide?.stop()
      this.moveTo(this.scroll + dy)
    })
    const outside = (pointer: Phaser.Input.Pointer) => release(pointer)
    input.on(Phaser.Input.Events.POINTER_MOVE, move)
    input.on(Phaser.Input.Events.POINTER_UP, release)
    input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, outside)
    zone.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.glide?.stop()
      input.off(Phaser.Input.Events.POINTER_MOVE, move)
      input.off(Phaser.Input.Events.POINTER_UP, release)
      input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, outside)
    })
  }

  /** A quick drag goes on a little after the finger leaves. */
  private flick(speed: number): void {
    const to = clampScroll(this.scroll - speed * PICK_SCROLL.glideShare, this.layout.height, this.viewHeight)
    if (to === this.scroll) return
    this.glide = this.scene.tweens.addCounter({
      from: this.scroll,
      to,
      duration: PICK_SCROLL.glideMs,
      ease: 'Cubic.easeOut',
      onUpdate: (tween) => this.moveTo(tween.getValue() ?? to),
    })
  }

  private pickAt(x: number, y: number): void {
    const inside = (box: { x: number; y: number; width: number; height: number }) =>
      x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height
    const index = this.layout.cells.findIndex(inside)
    if (index >= 0) this.options.onPick(index)
  }
}
