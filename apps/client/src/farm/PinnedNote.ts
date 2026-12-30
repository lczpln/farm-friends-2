import { DANILO_NOTE, type AwayNews, type TheftLetter } from '@ff2/shared'
import Phaser from 'phaser'
import { DANILO_NOTE_DEPTH, DANILO_NOTE_LOOK } from '../constants/danilo'
import { BUTTON_FONT_KEY, ICONS_KEY, NAME_FONT_KEY } from '../constants/entry'
import { DANILO_NOTE_SCENE } from '../constants/entryArt'
import { BAG_SLOT, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { LUCK_ICON, LUCK_NOTE_VERB } from '../constants/luck'
import { THEFT_TEXT } from '../constants/theft'
import { SaleSlip } from './SaleSlip'
import type { SlipNote } from './slips'
import { iconFrame } from '../ui/icons'
import { cutToWidth } from '../ui/letter/letterText'
import { wrapEvenly } from '../ui/wrapWords'

/** Or what he saw while the owner was away, in his own words: who took what (#191), then who helped (#359), one line each. */
export interface NoteLines {
  words: TheftLetter
  news: AwayNews
}

/** Who did what, with which thing and how many. */
interface Doing {
  name: string
  verb: string
  /** The colour of the tag the verb stands on. */
  tag: number
  icon: string
  qty: number
}

/** A part of one of the note's rows: a word or an icon, on a coloured tag or not. */
interface RowPart {
  drawn: Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText
  tag?: number
  /** How much lower than the row's middle it stands. */
  drop?: number
}

interface Row {
  parts: readonly RowPart[]
  height: number
}

const widthOf = ({ drawn, tag }: RowPart): number =>
  Math.round(drawn.displayWidth) + (tag === undefined ? 0 : DANILO_NOTE_LOOK.verbTag.paddingX * 2)

const heightOf = (rows: readonly Row[]): number => rows.reduce((sum, { height }) => sum + height, 0)

/** A letter pinned on the screen: Danilo's lines, or a sale's slip (his midnight payment, the stall's sales #765). */
export class PinnedNote {
  private readonly dim: Phaser.GameObjects.Rectangle
  private readonly note: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image
  private readonly letter: Phaser.GameObjects.Container
  /** What hangs on the paper's edges, drawn again for each letter's height: title, pin, folded corner, scrawl. */
  private readonly trimmings: Phaser.GameObjects.Container
  private receipt: SaleSlip | undefined
  private readonly sale: Phaser.GameObjects.Container
  /** Who did what: the name, "levou" on red or "ajudou" on green, the thing's icon and its count. */
  private readonly lines: Phaser.GameObjects.Container
  private open = false
  /** The stamp is landing on a slip that is collected with this tap. */
  private collecting = false
  private onClosed: ((coinAt: { x: number; y: number }) => void) | undefined

  constructor(private readonly scene: Phaser.Scene) {
    this.dim = scene.add
      .rectangle(0, 0, 1, 1, 0x000000, DANILO_NOTE_LOOK.motion.dimAlpha)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + DANILO_NOTE_DEPTH.dim)
      .setVisible(false)
    const events = Phaser.Input.Events
    this.dim.setInteractive().on(events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (!this.receipt || this.receipt.canClose(pointer)) this.close()
    })
    this.dim.on(events.GAMEOBJECT_POINTER_DOWN, () => this.receipt?.start())
    this.dim.on(events.GAMEOBJECT_POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown) this.receipt?.move(pointer)
    })
    this.dim.on(events.GAMEOBJECT_POINTER_WHEEL, (_pointer: Phaser.Input.Pointer, _dx: number, dy: number) =>
      this.receipt?.wheel(dy),
    )

    // Everything on the note is drawn around its middle, so the tilt and the fold turn it as one sheet.
    this.paper = scene.add.image(0, 0, DANILO_NOTE_SCENE)
    this.paper.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.close())
    this.trimmings = scene.add.container(0, 0)
    this.lines = scene.add.container(0, 0)
    this.letter = scene.add.container(0, 0, [this.paper, this.trimmings, this.lines])
    this.sale = scene.add.container(0, 0)
    this.note = scene.add
      .container(0, 0, [this.letter, this.sale])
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

  show(content: SlipNote | NoteLines, onClosed: (coinAt: { x: number; y: number }) => void): void {
    this.scene.tweens.killTweensOf([this.note, this.dim])
    this.onClosed = onClosed
    this.open = true
    this.sale.removeAll(true)
    this.receipt = undefined
    this.letter.setVisible(!('slip' in content))
    if ('news' in content) this.fillNews(content)
    else {
      this.receipt = new SaleSlip(this.scene, content.slip)
      const top = -this.receipt.halfHeight - 66
      const sheet = this.scene.add
        .image(0, -28, DANILO_NOTE_SCENE)
        .setDisplaySize(316, this.receipt.halfHeight * 2 + 76)
      const title = this.inkText(content.title, DANILO_NOTE_LOOK.ink)
        .setOrigin(0.5)
        .setPosition(0, top + 27)
      const message = this.inkText(content.message, DANILO_NOTE_LOOK.fadedInk)
        .setOrigin(0.5)
        .setPosition(0, top + 49)
      if (message.width > 288) message.setScale(288 / message.width, 1)
      this.sale.add([sheet, this.pin(top - 10), title, message, this.receipt.root])
      this.sale.setY(28)
    }
    const { width, height } = this.scene.scale
    const { motion } = DANILO_NOTE_LOOK
    const tiltDegrees = this.receipt ? 0 : DANILO_NOTE_LOOK.tiltDegrees
    this.dim.setSize(width, height).setVisible(true).setAlpha(0)
    ;(this.dim.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(width, height)
    const middle = { x: Math.round(width / 2), y: Math.round(height / 2) }
    this.note
      .setPosition(middle.x, middle.y - motion.dropFrom)
      .setAngle(tiltDegrees + motion.swingDegrees)
      .setScale(
        this.receipt
          ? Math.min(1, (width - 4) / 316, (height - 8) / (this.receipt.halfHeight * 2 + 76))
          : Math.min(1, height / (this.paper.displayHeight + DANILO_NOTE_LOOK.screenMargin * 2)),
      )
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
   * His words, then one row per theft and one per friend who helped, then his last word. The paper grows with what he
   * wrote.
   */
  private fillNews({ words, news }: NoteLines): void {
    const { maxLines, maxFriends, titleHeight, scrawlHeight, letterGap, verbTag } = DANILO_NOTE_LOOK
    const theft = { verb: THEFT_TEXT.noteVerb, tag: verbTag.took }
    const luck = { verb: LUCK_NOTE_VERB, tag: verbTag.helped, icon: LUCK_ICON }
    const thefts = news.losses.map(({ name, itemId, qty }) => ({ ...theft, name, icon: itemId, qty }))
    const help = news.luck.map(({ name, qty }) => ({ ...luck, name, qty }))
    const took = this.rowsOf(thefts, maxLines)
    const helped = this.rowsOf(help, maxFriends)
    const groupGap = took.length > 0 && helped.length > 0 ? DANILO_NOTE_LOOK.groupGap : 0
    const opening = this.paragraph(words.opening)
    const closing = this.paragraph(words.closing)
    const list = heightOf(took) + groupGap + heightOf(helped)
    const height = titleHeight + opening.height + list + closing.height + letterGap * 3 + scrawlHeight
    this.layPaper(height)
    this.lines.removeAll(true)
    let y = -Math.round(height / 2) + titleHeight + letterGap
    opening.setPosition(-Math.round(opening.width / 2), y)
    y += opening.height + letterGap
    this.addRows(took, y)
    this.addRows(helped, y + heightOf(took) + groupGap)
    closing.setPosition(-Math.round(closing.width / 2), y + list + letterGap)
    this.lines.add([opening, closing])
  }

  /** One row each; more than `most` of them end in "e mais N". */
  private rowsOf(doings: readonly Doing[], most: number): Row[] {
    const { theftIcon, lineGap, moreHeight, ink } = DANILO_NOTE_LOOK
    const shown = doings.length > most ? doings.slice(0, most - 1) : doings
    const rows: Row[] = shown.map((doing) => ({ parts: this.doingRow(doing), height: theftIcon + lineGap }))
    const more = doings.length - shown.length
    if (more > 0) rows.push({ parts: [{ drawn: this.inkText(THEFT_TEXT.noteMore(more), ink) }], height: moreHeight })
    return rows
  }

  /** What he says around the list, broken to the paper's width, its lines centred. */
  private paragraph(text: string): Phaser.GameObjects.BitmapText {
    const words = this.inkText('', DANILO_NOTE_LOOK.ink).setOrigin(0, 0).setCenterAlign()
    return words.setText(wrapEvenly(text, (line) => words.setText(line).width, DANILO_NOTE_LOOK.textWidth))
  }

  /** Rows of parts centred one under another from `top` on. */
  private addRows(rows: readonly Row[], top: number): void {
    const gap = DANILO_NOTE_LOOK.coinGap
    let y = top
    for (const { parts, height } of rows) {
      const width = parts.reduce((sum, part) => sum + widthOf(part), 0) + gap * (parts.length - 1)
      let x = -Math.round(width / 2)
      for (const part of parts) {
        const middle = y + Math.round(height / 2)
        const inset = part.tag === undefined ? 0 : DANILO_NOTE_LOOK.verbTag.paddingX
        if (part.tag !== undefined) this.lines.add(this.tagBehind(x, middle, widthOf(part), part.tag))
        this.lines.add(part.drawn.setOrigin(0, 0.5).setPosition(x + inset, middle + (part.drop ?? 0)))
        x += widthOf(part) + gap
      }
      y += height
    }
  }

  /** The coloured tag a verb stands on. */
  private tagBehind(left: number, middle: number, width: number, colour: number): Phaser.GameObjects.Graphics {
    const { above, below, corner } = DANILO_NOTE_LOOK.verbTag
    const top = middle - above
    const height = above + below
    return this.scene.add
      .graphics()
      .fillStyle(colour)
      .fillRect(left, top + corner, width, height - corner * 2)
      .fillRect(left + corner, top, width - corner * 2, height)
  }

  /** The paper at a letter's height, with what hangs on its edges. */
  private layPaper(height: number): void {
    const { titleTop, ink } = DANILO_NOTE_LOOK
    this.paper.setDisplaySize(this.paper.width, height)
    const halfW = Math.round(this.paper.width / 2)
    const halfH = Math.round(height / 2)
    const title = this.scene.add
      .bitmapText(0, titleTop - halfH, BUTTON_FONT_KEY, DANILO_NOTE.title)
      .setOrigin(0.5, 0)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(ink)
    this.trimmings.removeAll(true)
    this.trimmings.add([this.dogEar(halfW, halfH), this.pin(-halfH), title, this.scrawl(halfW, halfH)])
  }

  /** The name, the verb on its tag, always there, the thing's icon and "x1". */
  private doingRow(doing: Doing): RowPart[] {
    const look = DANILO_NOTE_LOOK
    const verb: RowPart = { drawn: this.inkText(doing.verb, look.verbTag.letters), tag: doing.tag }
    const icon = this.scene.add.image(0, 0, ICONS_KEY, iconFrame(this.scene, doing.icon))
    icon.setScale(look.theftIcon / icon.width)
    const rest: RowPart[] = [verb, { drawn: icon }, { drawn: this.inkText(`x${doing.qty}`, look.ink) }]
    const room = rest.reduce((left, part) => left - widthOf(part) - look.coinGap, look.rowWidth)
    return [this.nameWithin(doing.name, room), ...rest]
  }

  /** A name too long for its room goes in the small capitals; one too wide even there is cut, never squeezed (critic). */
  private nameWithin(name: string, room: number): RowPart {
    const { ink, smallCapitalsDrop } = DANILO_NOTE_LOOK
    const words = this.inkText(name, ink)
    if (words.width <= room) return { drawn: words }
    words.destroy()
    const capitals = this.inkText('', ink, NAME_FONT_KEY)
    capitals.setText(cutToWidth(name.toLocaleUpperCase('pt-BR'), room, (line) => capitals.setText(line).width))
    return { drawn: capitals, drop: smallCapitalsDrop }
  }

  private inkText(text: string, ink: number, font: string = LABEL_FONT_KEY): Phaser.GameObjects.BitmapText {
    return this.scene.add.bitmapText(0, 0, font, text).setTintMode(Phaser.TintModes.FILL).setTint(ink)
  }

  private close(): void {
    if (!this.open || this.collecting) return
    this.collecting = this.receipt?.collect(() => this.foldAway()) ?? false
    if (!this.collecting) this.foldAway()
  }

  private foldAway(): void {
    this.collecting = false
    this.scene.tweens.killTweensOf([this.note, this.dim])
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
    const point = (this.receipt?.coin ?? this.note).getWorldTransformMatrix().transformPoint(0, 0)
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
