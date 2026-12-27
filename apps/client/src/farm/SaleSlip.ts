import Phaser from 'phaser'
import { DANILO_NOTE_LOOK } from '../constants/danilo'
import { ICONS_KEY, NAME_FONT_KEY, RECEIPT_FONT_KEY } from '../constants/entry'
import { COIN_ICON, LABEL_FONT_KEY, QUALITY_STAR_ICON } from '../constants/ui'
import { formatReis } from '../ui/formatReis'
import { iconFrame } from '../ui/icons'
import { wrapWords } from '../ui/wrapWords'
import type { Slip } from './slips'

const ROW = 38
const HEADER = 128
const FOOTER = 106
const INK = 0x412d20
const FADED = 0x796043
const GREEN = 0x355d35
/** Between the two lines of a long name: both stay inside their row. */
const NAME_LINE_SPACING = -4
const PAPER = 0xfff9e4

/** The slip of a sale, on a pinned note (Danilo's payment, the stall's sales #765). Coordinates are art pixels from its top left. Only whole rows move. */
export class SaleSlip {
  readonly root: Phaser.GameObjects.Container
  readonly coin: Phaser.GameObjects.Image
  readonly halfHeight: number
  private readonly rows: Phaser.GameObjects.Container
  private readonly visible: number
  private first = 0
  private dragStart = 0
  private dragged = false
  /** The rubber stamp, still off the paper. */
  private stamp: Phaser.GameObjects.Container | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly slip: Slip,
  ) {
    this.visible = Math.max(
      1,
      Math.min(6, slip.rows.length, Math.floor((scene.scale.height - HEADER - FOOTER - 84) / ROW)),
    )
    const bottom = HEADER + ROW * this.visible
    this.halfHeight = (bottom + FOOTER) / 2
    this.root = scene.add.container(-150, -this.halfHeight)
    this.rows = scene.add.container(0, HEADER)
    this.drawSlip(bottom)
    this.print(150, 24, slip.heading, LABEL_FONT_KEY, 198, 0.5)
    this.print(20, 49, slip.stamp.date, LABEL_FONT_KEY, 116, 0, FADED)
    this.print(280, 49, slip.stamp.hour, LABEL_FONT_KEY, 68, 1, FADED)
    this.print(150, 74, slip.place, NAME_FONT_KEY, 200, 0.5, FADED)
    slip.columns.forEach(({ label, x }, i) => this.print(x, 106, label, NAME_FONT_KEY, 110, i ? 1 : 0))
    this.root.add(this.rows)
    this.drawRows()
    this.print(18, bottom + 40, slip.totalLabel, LABEL_FONT_KEY, 132, 0, GREEN)
    const total = this.print(282, bottom + 40, formatReis(slip.total), LABEL_FONT_KEY, 94, 1, GREEN)
    this.coin = scene.add.image(
      264 - Math.round(total.displayWidth),
      bottom + 40,
      ICONS_KEY,
      iconFrame(scene, COIN_ICON),
    )
    this.root.add(this.coin)
    this.scene.tweens.add({
      targets: this.coin,
      delay: DANILO_NOTE_LOOK.motion.inMs + 260,
      scale: 1.22,
      yoyo: true,
      duration: 100,
    })
    this.print(280, bottom + 65, 'RÉIS', NAME_FONT_KEY, 52, 1, GREEN)
    this.print(150, bottom + 88, slip.collect ?? 'Toque para fechar', LABEL_FONT_KEY, 200, 0.5, FADED)
  }

  private drawSlip(bottom: number): void {
    const g = this.scene.add.graphics()
    this.root.add(g)
    const edge = bottom + 100
    g.fillStyle(0x552f18, 0.22).fillRect(5, 4, 296, edge)
    g.fillStyle(PAPER).fillRect(2, 0, 296, edge)
    for (let x = 2; x < 298; x += 8) {
      g.fillRect(x + 1, edge, 6, 2).fillRect(x + 3, edge + 2, 2, 2)
    }
    g.fillStyle(0xe2d6b9).fillRect(2, 0, 296, 2)
    g.fillStyle(FADED, 0.85)
    for (const x of [20, 238]) g.fillRect(x, 22, 42, 2).fillRect(x, 26, 42, 1)
    for (const y of [90, 120, bottom, bottom + 24]) {
      g.fillStyle(FADED, 0.72)
      for (let x = 18; x < 282; x += 8) g.fillRect(x, y, 5, 1)
    }
    this.markPaid(g, bottom)
  }

  /** The bar code and the stamp of money already handed over. */
  private markPaid(g: Phaser.GameObjects.Graphics, bottom: number): void {
    // Alternating narrow and wide bars, like a thermal printer's end mark.
    let x = 20
    g.fillStyle(INK, 0.86)
    for (const bar of '211232111312121122131121312121131121') {
      g.fillRect(x, bottom + 58, Number(bar), 12)
      x += Number(bar) + 2
    }
    const rim = this.scene.add.graphics().lineStyle(2, GREEN, 0.8).strokeRect(-28, -9, 56, 18)
    const stamp = this.scene.add.container(194, bottom + 67, [rim]).setAngle(-6)
    this.root.add(stamp)
    this.print(0, 0, 'PAGO', NAME_FONT_KEY, 48, 0.5, GREEN, stamp)
    stamp.setScale(1.65).setAlpha(0)
    this.stamp = stamp
    // The ink lands just after the letter settles. The amount is readable from the start.
    if (!this.slip.collect) this.press(DANILO_NOTE_LOOK.motion.inMs + 90)
  }

  /** A slip that is collected on closing: the stamp lands now, and `then` runs. False on one that only closes. */
  collect(then: () => void): boolean {
    if (!this.slip.collect) return false
    this.press(0, then)
    return true
  }

  private press(delay: number, then?: () => void): void {
    this.scene.tweens.add({
      targets: this.stamp,
      delay,
      duration: 170,
      ease: 'Quad.easeIn',
      alpha: 1,
      scale: 1,
      // The ink is seen on the paper before anything moves on.
      ...(then && { completeDelay: 160, onComplete: then }),
    })
  }

  private print(
    x: number,
    y: number,
    value: string,
    font: string,
    width: number,
    origin = 0,
    ink = INK,
    parent = this.root,
  ) {
    const text = this.scene.add
      .bitmapText(x, y, font, value)
      .setOrigin(origin, 0.5)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(ink)
    if (text.width > width) text.setScale(width / text.width, 1)
    parent.add(text)
    return text
  }

  /** An item's name, on two lines when one has no room for it. */
  private printName(y: number, name: string, room: number): void {
    const text = this.print(50, y, '', NAME_FONT_KEY, room, 0, INK, this.rows).setLineSpacing(NAME_LINE_SPACING)
    text.setText(wrapWords(name, (line) => text.setText(line).width <= room).join('\n'))
    if (text.width > room) text.setScale(room / text.width, 1)
  }

  private drawRows(): void {
    this.rows.removeAll(true)
    const { rows, columns } = this.slip
    const end = this.first + this.visible
    const marks = this.scene.add.graphics()
    this.rows.add(marks)
    rows.slice(this.first, end).forEach(({ itemId, quality, name, figures }, i) => {
      const y = i * ROW + 15
      if (i % 2 === 0) marks.fillStyle(0xe9d8b4, 0.32).fillRect(12, y - 18, 272, 36)
      this.rows.add(this.scene.add.image(30, y, ICONS_KEY, iconFrame(this.scene, itemId)))
      for (let s = 0; s < quality; s++) {
        this.rows.add(this.scene.add.image(20 + s * 10, y - 12, ICONS_KEY, iconFrame(this.scene, QUALITY_STAR_ICON)))
      }
      const firstFigure = columns[1]!.x
      const room = firstFigure - 80
      this.printName(y - 1, name, room)
      figures.forEach((figure, f) => {
        const { x } = columns[f + 1]!
        const isTotal = f === figures.length - 1
        const font = isTotal ? LABEL_FONT_KEY : RECEIPT_FONT_KEY
        this.print(x, isTotal ? y - 1 : y + 4, figure, font, isTotal ? 62 : f ? 50 : 27, 1, INK, this.rows)
      })
    })
    const height = this.visible * ROW
    const scrolling = rows.length > this.visible
    if (scrolling) {
      const size = Math.max(12, Math.round((height * this.visible) / rows.length))
      const offset = Math.round(((height - size) * this.first) / (rows.length - this.visible))
      marks.fillStyle(0xe2d6b9).fillRect(287, 0, 4, height - 4)
      marks.fillStyle(FADED).fillRect(287, offset, 4, size - 4)
    }
    const range = scrolling
      ? `${this.first + 1}-${end} de ${rows.length}   ${this.first ? '↑' : ''}${end < rows.length ? '↓' : ''}`
      : (this.slip.count ?? `${rows.length} ${rows.length === 1 ? 'item' : 'itens'}`)
    this.print(150, height + 12, range, LABEL_FONT_KEY, 214, 0.5, FADED, this.rows)
  }

  private scroll(to: number): void {
    const next = Math.max(0, Math.min(this.slip.rows.length - this.visible, to))
    if (next === this.first) return
    this.first = next
    this.drawRows()
  }

  wheel(delta: number): void {
    this.scroll(this.first + Math.sign(delta))
  }

  start(): void {
    this.dragStart = this.first
    this.dragged = false
  }

  move(pointer: Phaser.Input.Pointer): void {
    const dy = pointer.downY - pointer.y
    if (Math.abs(dy) > 6) this.dragged = true
    this.scroll(this.dragStart + Math.round(dy / ROW))
  }

  canClose(pointer: Phaser.Input.Pointer): boolean {
    return !this.dragged && pointer.getDistance() < 8
  }
}
