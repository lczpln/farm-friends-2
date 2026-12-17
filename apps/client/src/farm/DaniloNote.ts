import { DANILO_NOTE, type ItemStack, type TheftNote } from '@ff2/shared'
import Phaser from 'phaser'
import { DANILO_NOTE_DEPTH, DANILO_NOTE_LOOK } from '../constants/danilo'
import { BUTTON_FONT_KEY, COUNT_FONT_KEY, ICONS_KEY } from '../constants/entry'
import { DANILO_NOTE_SCENE } from '../constants/entryArt'
import { BAG_SLOT, COIN_ICON, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { THEFT_TEXT } from '../constants/theft'
import { formatReis } from '../ui/formatReis'
import { iconFrame } from '../ui/icons'
import { ensurePressedSlotTexture } from '../ui/kit/pressedSlot'

/** What the note says: what Danilo took and what he paid. */
export interface DaniloNoteContent {
  items: readonly ItemStack[]
  reis: number
}

/** Or what he saw while the owner was away: who took what from the plots (#191), one line each. */
export interface DaniloNoteLines {
  lines: readonly TheftNote[]
}

/** Or what he brought from Dona Cida's forge (#171): a heading in faded ink, then each tool's icon and name. */
export interface DaniloNoteTools {
  heading: string
  tools: readonly { icon: string; name: string }[]
}

/** A part of one of the note's rows: a word or an icon. */
type RowPart = Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText

/** The pressed slot's picture under each item (the Bolsa's look, at the note's slot size). */
const SLOT_KEY = 'danilo-note-slot'

/** One count per item, whatever its quality: the note shows what went, the stars were judged at the harvest. */
function countsByItem(items: readonly ItemStack[]): { itemId: string; qty: number }[] {
  const counts = new Map<string, number>()
  for (const stack of items) counts.set(stack.itemId, (counts.get(stack.itemId) ?? 0) + stack.qty)
  return [...counts].map(([itemId, qty]) => ({ itemId, qty }))
}

/**
 * Danilo's note (Lucas 2026-12-11; critic r1: a loose paper, not a framed panel): a player who was away at midnight
 * finds it on entering the farm. A folded sheet pinned at the top and tilted a little, a dog-eared corner, "Do Danilo"
 * in ink, what he took in pressed slots with their counts, what he paid by a coin, and his scrawl. A tap anywhere folds
 * it away; then `onClosed` gets the coin's place on the screen and the coins fly from there.
 */
export class DaniloNote {
  private readonly dim: Phaser.GameObjects.Rectangle
  private readonly note: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image
  private readonly coin: Phaser.GameObjects.Image
  private readonly paid: Phaser.GameObjects.BitmapText
  private readonly more: Phaser.GameObjects.BitmapText
  private readonly row: Phaser.GameObjects.Container
  /** The thefts' lines: the name in full ink, "levou" fainter, the crop's icon and its count. */
  private readonly lines: Phaser.GameObjects.Container
  private open = false
  private onClosed: ((coinAt: { x: number; y: number }) => void) | undefined

  constructor(private readonly scene: Phaser.Scene) {
    const look = DANILO_NOTE_LOOK
    ensurePressedSlotTexture(scene, SLOT_KEY, look.slot)
    this.dim = scene.add
      .rectangle(0, 0, 1, 1, 0x000000, look.motion.dimAlpha)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + DANILO_NOTE_DEPTH.dim)
      .setVisible(false)
    this.dim.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.close())

    // Everything on the note is drawn around its middle, so the tilt and the fold turn it as one sheet.
    this.paper = scene.add.image(0, 0, DANILO_NOTE_SCENE)
    const halfW = Math.round(this.paper.width / 2)
    const halfH = Math.round(this.paper.height / 2)
    this.paper.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.close())
    const top = -halfH + look.padding
    const title = scene.add
      .bitmapText(0, top, BUTTON_FONT_KEY, DANILO_NOTE.title)
      .setOrigin(0.5, 0)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(look.ink)
    this.paid = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setOrigin(0, 0.5)
    this.coin = scene.add.image(0, 0, ICONS_KEY, iconFrame(scene, COIN_ICON)).setOrigin(0, 0.5)
    this.more = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setOrigin(0, 0.5)
    this.row = scene.add.container(0, 0)
    this.lines = scene.add.container(0, 0)
    this.note = scene.add
      .container(0, 0, [
        this.paper,
        this.dogEar(halfW, halfH),
        this.pin(-halfH),
        title,
        this.row,
        this.lines,
        this.coin,
        this.paid,
        this.more,
        this.scrawl(halfW, halfH),
      ])
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + DANILO_NOTE_DEPTH.paper)
      .setVisible(false)
    // A container's children test their own scroll factor for taps.
    this.paper.setScrollFactor(0)
  }

  get isOpen(): boolean {
    return this.open
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.dim || gameObject === this.paper
  }

  show(
    content: DaniloNoteContent | DaniloNoteLines | DaniloNoteTools,
    onClosed: (coinAt: { x: number; y: number }) => void,
  ): void {
    this.onClosed = onClosed
    this.open = true
    if ('lines' in content) this.fillLines(content.lines)
    else if ('tools' in content) this.fillTools(content)
    else this.fill(content)
    const { width, height } = this.scene.scale
    const { motion, tiltDegrees } = DANILO_NOTE_LOOK
    this.dim.setSize(width, height).setVisible(true).setAlpha(0)
    ;(this.dim.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(width, height)
    const middle = { x: Math.round(width / 2), y: Math.round(height / 2) }
    this.note
      .setPosition(middle.x, middle.y - motion.dropFrom)
      .setAngle(tiltDegrees + motion.swingDegrees)
      .setScale(1)
      .setAlpha(0)
      .setVisible(true)
    this.scene.tweens.add({ targets: this.dim, alpha: 1, duration: motion.inMs })
    this.scene.tweens.add({
      targets: this.note,
      y: middle.y,
      angle: tiltDegrees,
      alpha: 1,
      duration: motion.inMs,
      ease: 'Back.easeOut',
    })
  }

  /**
   * His lines under the title, one row each, centred: the thief's name in full ink, "levou" in faded ink, the crop's
   * icon and "x1" (critic r1). More than `maxLines` thefts end in "+N"; the row and the paid line stay hidden.
   */
  private fillLines(lines: readonly TheftNote[]): void {
    const { maxLines, ink } = DANILO_NOTE_LOOK
    const shown = lines.length > maxLines ? lines.slice(0, maxLines - 1) : lines
    const rows = shown.map((note) => this.theftRow(note))
    if (lines.length > shown.length) rows.push([this.inkText(`+${lines.length - shown.length}`, ink)])
    this.fillRows(rows)
  }

  /** The tools Danilo brought from the forge (#171): the heading, then one row per tool (icon and name). */
  private fillTools(content: DaniloNoteTools): void {
    const { maxLines, ink, fadedInk, theftIcon } = DANILO_NOTE_LOOK
    const shown = content.tools.slice(0, maxLines - 1)
    const rows: RowPart[][] = [[this.inkText(content.heading, fadedInk)]]
    for (const tool of shown) {
      const icon = this.scene.add.image(0, 0, ICONS_KEY, iconFrame(this.scene, tool.icon))
      icon.setScale(theftIcon / icon.width)
      rows.push([icon, this.inkText(tool.name, ink)])
    }
    const more = content.tools.length - shown.length
    if (more > 0) rows[rows.length - 1]!.push(this.inkText(`+${more}`, fadedInk))
    this.fillRows(rows)
  }

  /** Rows of parts centred one under another in the note's middle; the payout's row and paid line stay hidden. */
  private fillRows(rows: readonly (readonly RowPart[])[]): void {
    const look = DANILO_NOTE_LOOK
    this.setPaidShown(false)
    this.lines.removeAll(true)
    const rowHeight = look.theftIcon + look.lineGap
    let y = look.linesDrop - Math.round(((rows.length - 1) * rowHeight) / 2)
    for (const parts of rows) {
      const gap = look.coinGap
      const width = parts.reduce((sum, part) => sum + part.displayWidth, 0) + gap * (parts.length - 1)
      let x = -Math.round(width / 2)
      for (const part of parts) {
        part.setOrigin(0, 0.5).setPosition(x, y)
        x += Math.round(part.displayWidth) + gap
        this.lines.add(part)
      }
      y += rowHeight
    }
    this.lines.setVisible(true)
  }

  /** A theft's row: the thief's name in full ink, "levou" in faded ink, the crop's icon and "x1" (critic r1). */
  private theftRow(note: TheftNote): RowPart[] {
    const look = DANILO_NOTE_LOOK
    const name = this.inkText(note.name, look.ink)
    const verb = this.inkText(THEFT_TEXT.noteVerb, look.fadedInk)
    const icon = this.scene.add.image(0, 0, ICONS_KEY, iconFrame(this.scene, note.itemId))
    icon.setScale(look.theftIcon / icon.width)
    const count = this.inkText(`x${note.qty}`, look.ink)
    return [name, verb, icon, count]
  }

  private inkText(text: string, ink: number): Phaser.GameObjects.BitmapText {
    return this.scene.add.bitmapText(0, 0, LABEL_FONT_KEY, text).setTintMode(Phaser.TintModes.FILL).setTint(ink)
  }

  private setPaidShown(shown: boolean): void {
    this.row.setVisible(shown)
    this.coin.setVisible(shown)
    this.paid.setVisible(shown)
    this.more.setVisible(shown)
  }

  /** Lays out what he took and what he paid on the paper. */
  private fill(content: DaniloNoteContent): void {
    this.setPaidShown(true)
    this.lines.setVisible(false)
    const look = DANILO_NOTE_LOOK
    const counts = countsByItem(content.items)
    const shown = counts.length > look.maxIcons ? counts.slice(0, look.maxIcons - 1) : counts
    this.row.removeAll(true)
    const step = look.slot + look.slotGap
    this.more.setText(counts.length > shown.length ? `+${counts.length - shown.length}` : '')
    const moreWidth = this.more.text ? look.slotGap + this.more.width : 0
    const rowWidth = shown.length * step - look.slotGap + moreWidth
    let left = -Math.round(rowWidth / 2)
    const rowY = -look.rowLift
    for (const { itemId, qty } of shown) {
      const centre = left + look.slot / 2
      const slot = this.scene.add.image(centre, rowY, SLOT_KEY)
      const icon = this.scene.add.image(centre, rowY, ICONS_KEY, iconFrame(this.scene, itemId))
      const count = this.scene.add
        .bitmapText(
          left + look.slot - look.countInset,
          rowY + look.slot / 2 - look.countInset,
          COUNT_FONT_KEY,
          String(qty),
        )
        .setOrigin(1, 1)
      this.row.add([slot, icon, count])
      left += step
    }
    this.more.setPosition(left, rowY)

    this.paid.setText(DANILO_NOTE.paid.replace('{reis}', formatReis(content.reis)))
    const lineWidth = this.coin.width + look.coinGap + this.paid.width
    const lineY =
      Math.round(this.paper.height / 2) - look.padding - Math.round(this.coin.height / 2) - look.scrawl.height
    const lineLeft = -Math.round(lineWidth / 2)
    this.coin.setPosition(lineLeft, lineY)
    this.paid.setPosition(lineLeft + this.coin.width + look.coinGap, lineY)
  }

  private close(): void {
    if (!this.open) return
    this.open = false
    const coinAt = this.coinOnScreen()
    const { motion } = DANILO_NOTE_LOOK
    // Folded away: the sheet flattens to a line and lifts off, then the coins fly from where the coin was.
    this.scene.tweens.add({ targets: this.dim, alpha: 0, duration: motion.outMs })
    this.scene.tweens.add({
      targets: this.note,
      scaleY: 0,
      y: this.note.y - motion.dropFrom,
      alpha: 0,
      duration: motion.outMs,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.note.setVisible(false)
        this.dim.setVisible(false)
      },
    })
    const onClosed = this.onClosed
    this.onClosed = undefined
    onClosed?.(coinAt)
  }

  /** The coin's middle on the screen, through the note's tilt. */
  private coinOnScreen(): { x: number; y: number } {
    const local = { x: this.coin.x + this.coin.width / 2, y: this.coin.y }
    const point = this.note.getWorldTransformMatrix().transformPoint(local.x, local.y)
    return { x: point.x, y: point.y }
  }

  /** The red pin at the top middle, with its shadow on the paper. */
  private pin(top: number): Phaser.GameObjects.Graphics {
    const { radius, head, rim, spot, shadow, shadowAlpha } = DANILO_NOTE_LOOK.pin
    const g = this.scene.add.graphics()
    const y = top + radius * 2
    g.fillStyle(shadow, shadowAlpha).fillCircle(radius / 2, y + radius / 2, radius)
    g.fillStyle(rim).fillCircle(0, y, radius + 1)
    g.fillStyle(head).fillCircle(0, y, radius)
    g.fillStyle(spot).fillRect(-Math.round(radius / 2), y - Math.round(radius / 2), 2, 2)
    return g
  }

  /** The bottom right corner folded over: the paper's back, in shadow, along a crease. */
  private dogEar(halfW: number, halfH: number): Phaser.GameObjects.Graphics {
    const { size, back, crease } = DANILO_NOTE_LOOK.dogEar
    const g = this.scene.add.graphics()
    const right = halfW
    const bottom = halfH
    g.fillStyle(back).fillTriangle(right - size, bottom, right, bottom - size, right - size, bottom - size)
    g.lineStyle(BAG_SLOT.edge, crease).lineBetween(right - size, bottom, right, bottom - size)
    return g
  }

  /** His scrawl under the paid line, at the right: a pen line of a few loops. */
  private scrawl(halfW: number, halfH: number): Phaser.GameObjects.Graphics {
    const { width, height, loops, line, alpha } = DANILO_NOTE_LOOK.scrawl
    const { padding, dogEar } = DANILO_NOTE_LOOK
    const g = this.scene.add.graphics().lineStyle(line, DANILO_NOTE_LOOK.ink, alpha)
    const left = halfW - padding - dogEar.size - width
    const baseline = halfH - padding
    g.beginPath()
    const points = loops * 8
    for (let i = 0; i <= points; i++) {
      const t = i / points
      const x = left + t * width
      const y = baseline - height / 2 - (Math.sin(t * loops * Math.PI * 2) * height) / 2
      if (i === 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.strokePath()
    return g
  }
}
