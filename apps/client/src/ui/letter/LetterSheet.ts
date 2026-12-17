import type { Letter } from '@ff2/shared'
import Phaser from 'phaser'
import { BUTTON_FONT_KEY, ICONS_KEY } from '../../constants/entry'
import { LETTER_SCENE, letterSealScene, LETTER_ART } from '../../constants/entryArt'
import { SOUND } from '../../constants/audio'
import { LETTER_DEPTH, LETTER_LOOK, LETTER_TEXT, UNLOCK_ICON } from '../../constants/mailbox'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { cutToWidth, letterDate, letterNews, letterWords, senderName } from './letterText'
import { npcHead } from './npcHead'

/** What the sheet needs from the game. */
export interface LetterSheetParts {
  /** The player's character name for the greeting, when known. */
  playerName: () => string | undefined
  play: (id: string) => void
  /** The sound of a letter opening (`carta`). */
  openSound: string
}

/**
 * A letter from an NPC, or the list of kept letters, on the letter paper (#289, art #291). A letter rises and unfolds
 * from a flat strip: the sender's head in the round frame at the top left (cut from their look), the text in the
 * label ink, their name as a signature, and the seal at the bottom right with one icon per unlock. A tap anywhere folds
 * it away. "Cartas" lays the kept letters on the same paper, newest first, a row each (head, line, date); a tap on a
 * row opens that letter.
 */
export class LetterSheet {
  private readonly dim: Phaser.GameObjects.Rectangle
  private readonly sheet: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image
  /** What is drawn on the paper now (cleared for every letter or list page). */
  private readonly content: Phaser.GameObjects.Container
  private open = false
  private onClosed: (() => void) | undefined
  /** Bumped on every fill, so a head that loads late never lands on another letter. */
  private fillId = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parts: LetterSheetParts,
  ) {
    this.dim = scene.add
      .rectangle(0, 0, 1, 1, 0x000000, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + LETTER_DEPTH.dim)
      .setVisible(false)
    this.dim.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.close())
    this.paper = scene.add.image(0, 0, LETTER_SCENE.paper).setScrollFactor(0)
    this.paper.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.onPaperTap())
    this.content = scene.add.container(0, 0)
    this.sheet = scene.add
      .container(0, 0, [this.paper, this.content])
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + LETTER_DEPTH.paper)
      .setVisible(false)
  }

  get isOpen(): boolean {
    return this.open
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.dim || gameObject === this.paper || this.content.exists(gameObject)
  }

  /** Opens one letter; `onClosed` runs when it is folded away. */
  showLetter(letter: Letter, onClosed: () => void): void {
    this.listing = undefined
    this.fillLetter(letter)
    this.unfold(onClosed)
  }

  /** Opens the kept letters, newest first; a tap on one calls `onPick` (the list closes first). */
  showList(letters: readonly Letter[], onPick: (letter: Letter) => void): void {
    this.listing = { letters, onPick, page: 0 }
    this.fillList()
    this.unfold(undefined)
  }

  /** Folds the sheet away. */
  close(): void {
    if (!this.open) return
    this.open = false
    const { motion } = LETTER_LOOK
    this.scene.tweens.killTweensOf([this.dim, this.sheet])
    this.scene.tweens.add({ targets: this.dim, fillAlpha: 0, duration: motion.outMs })
    this.scene.tweens.add({
      targets: this.sheet,
      scaleY: 0,
      y: this.sheet.y + motion.riseFrom,
      alpha: 0,
      duration: motion.outMs,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.sheet.setVisible(false)
        this.dim.setVisible(false)
      },
    })
    const onClosed = this.onClosed
    this.onClosed = undefined
    onClosed?.()
  }

  /** The list on show: its letters, what a pick does, and the page. */
  private listing: { letters: readonly Letter[]; onPick: (letter: Letter) => void; page: number } | undefined

  private onPaperTap(): void {
    // On the list, rows and arrows take their own taps; the paper around them does nothing.
    if (!this.listing) this.close()
  }

  private unfold(onClosed: (() => void) | undefined): void {
    this.onClosed = onClosed
    this.open = true
    const { width, height } = this.scene.scale
    const { motion } = LETTER_LOOK
    // The dim fades by its fill, never its alpha: Phaser leaves objects at alpha 0 out of input, and a tap in the
    // first frames of the unfold must still fold the letter away.
    this.dim.setSize(width, height).setVisible(true).setFillStyle(0x000000, 0)
    ;(this.dim.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(width, height)
    const middle = { x: Math.round(width / 2), y: Math.round(height / 2) }
    this.scene.tweens.killTweensOf([this.dim, this.sheet])
    this.sheet
      .setPosition(middle.x, middle.y + motion.riseFrom)
      .setScale(1, 0)
      .setAlpha(1)
      .setVisible(true)
    this.scene.tweens.add({ targets: this.dim, fillAlpha: motion.dimAlpha, duration: motion.inMs })
    this.scene.tweens.add({
      targets: this.sheet,
      y: middle.y,
      scaleY: 1,
      duration: motion.inMs,
      ease: 'Cubic.easeOut',
    })
    this.parts.play(this.parts.openSound)
  }

  /** The paper's top left and size, in the sheet's own px (it is drawn around its middle). */
  private get box(): { left: number; top: number; width: number; height: number } {
    const width = this.paper.width
    const height = this.paper.height
    return { left: -Math.round(width / 2), top: -Math.round(height / 2), width, height }
  }

  private fillLetter(letter: Letter): void {
    const fill = this.clear()
    const look = LETTER_LOOK
    const { left, top, width, height } = this.box
    const headX = left + look.headAt.x
    const headY = top + look.headAt.y
    this.addHead(letter.from, headX, headY, look.headRadius, fill)
    const frame = this.scene.add.image(headX, headY, LETTER_SCENE.headFrame)
    const words = letterWords(letter, this.parts.playerName())
    const [greeting = '', ...body] = words.lines
    // The greeting beside the head; the body under it, down to the seal's row.
    const hello = this.scene.add
      .bitmapText(headX + Math.round(frame.width / 2) + look.gap, headY, LABEL_FONT_KEY, greeting)
      .setOrigin(0, 0.5)
    const seal = this.addSeal(letter, left + width - look.sealFromCorner.x, top + height - look.sealFromCorner.y)
    const bodyTop = headY + Math.round(frame.height / 2) + look.gap
    const bodyBottom = seal.y - seal.height / 2 - look.gap
    const text = this.scene.add
      .bitmapText(left + look.padding, bodyTop, LABEL_FONT_KEY, body.join('\n\n'))
      .setMaxWidth(width - 2 * look.padding)
    // A long list of news keeps to the paper: the blank line between paragraphs goes first.
    if (bodyTop + text.height > bodyBottom) text.setText(body.join('\n'))
    const signature = this.scene.add
      .bitmapText(seal.x - seal.width / 2 - look.signatureGap, seal.y, LABEL_FONT_KEY, words.signature)
      .setOrigin(1, 0.5)
    this.content.add([frame, hello, text, signature])
  }

  /** The seal at (x, y) with one icon per unlock, side by side (none when the letter unlocks nothing). */
  private addSeal(letter: Letter, x: number, y: number): Phaser.GameObjects.Image {
    const icons = letter.unlocks.slice(0, LETTER_ART.maxSealIcons)
    const seal = this.scene.add.image(x, y, letterSealScene(Math.max(1, icons.length)))
    this.content.add(seal)
    const step = LETTER_LOOK.sealIconStep
    const first = x - ((icons.length - 1) * step) / 2
    icons.forEach((unlock, i) => {
      const iconX = Math.round(first + i * step)
      this.content.add(this.scene.add.image(iconX, y, ICONS_KEY, iconFrame(this.scene, UNLOCK_ICON[unlock])))
    })
    return seal
  }

  private fillList(): void {
    const listing = this.listing
    if (!listing) return
    const fill = this.clear()
    const look = LETTER_LOOK
    const { list } = look
    const { left, top, width, height } = this.box
    const title = this.scene.add
      .bitmapText(0, top + look.padding, BUTTON_FONT_KEY, LETTER_TEXT.listTitle)
      .setOrigin(0.5, 0)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(look.ink)
    this.content.add(title)
    const pages = Math.max(1, Math.ceil(listing.letters.length / list.rows))
    const shown = listing.letters.slice(listing.page * list.rows, (listing.page + 1) * list.rows)
    shown.forEach((letter, i) => {
      const rowY = top + list.top + list.rowHeight * i + Math.round(list.rowHeight / 2)
      this.addRow(letter, left, rowY, width, fill, () => {
        this.close()
        listing.onPick(letter)
      })
    })
    if (shown.length === 0) {
      this.content.add(
        this.scene.add.bitmapText(0, top + list.top, LABEL_FONT_KEY, LETTER_TEXT.empty).setOrigin(0.5, 0),
      )
    }
    if (pages > 1) this.addArrows(listing, pages, top + height - look.padding)
  }

  /** One kept letter: the sender's head (a red dot while unread), their name and the date, the news; tappable. */
  private addRow(letter: Letter, left: number, y: number, width: number, fill: number, onTap: () => void): void {
    const { list, padding, gap } = LETTER_LOOK
    const hit = this.scene.add
      .rectangle(0, y, width - 2 * padding, list.rowHeight, 0x000000, 0)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
    this.content.add(hit)
    const headX = left + padding + list.headRadius
    this.addHead(letter.from, headX, y, list.headRadius, fill, true)
    if (letter.readAt === null) {
      // Unread: a small red dot on the head's upper right, like a pip.
      const dot = list.unreadDot.size
      const at = Math.round(list.headRadius * Math.SQRT1_2)
      this.content.add(this.scene.add.rectangle(headX + at, y - at, dot, dot, list.unreadDot.colour))
    }
    // Two lines beside the head: who wrote, then the day it came and the news, cut to the row's width.
    const textLeft = headX + list.headRadius + gap
    const room = left + width - padding - textLeft
    const name = this.scene.add
      .bitmapText(textLeft, y - list.lineGap / 2, LABEL_FONT_KEY, senderName(letter))
      .setOrigin(0, 1)
    fitWidth(name, room)
    const line = this.scene.add
      .bitmapText(
        textLeft,
        y + list.lineGap / 2,
        LABEL_FONT_KEY,
        `${letterDate(letter.receivedAt)}  ${letterNews(letter)}`,
      )
      .setOrigin(0, 0)
    fitWidth(line, room)
    this.content.add([name, line])
  }

  private addArrows(listing: NonNullable<LetterSheet['listing']>, pages: number, bottom: number): void {
    const { list, padding } = LETTER_LOOK
    const { left, width } = this.box
    const turn = (step: number) => {
      listing.page = (listing.page + step + pages) % pages
      this.parts.play(SOUND.tap)
      this.fillList()
    }
    const back = this.scene.add.image(left + padding, bottom, ICONS_KEY, iconFrame(this.scene, list.arrowIcons.back))
    const next = this.scene.add.image(
      left + width - padding,
      bottom,
      ICONS_KEY,
      iconFrame(this.scene, list.arrowIcons.next),
    )
    back
      .setOrigin(0, 1)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => turn(-1))
    next
      .setOrigin(1, 1)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => turn(1))
    this.content.add([back, next])
  }

  /** The sender's head at (x, y) once cut from their look (it may take a moment the first time). */
  private addHead(from: string, x: number, y: number, radius: number, fill: number, underAll = false): void {
    void npcHead(this.scene, from, radius, LETTER_LOOK.headFocusBelowHead).then((key) => {
      if (!key || fill !== this.fillId || !this.sheet.active) return
      const head = this.scene.add.image(x, y, key)
      // On a letter, over the frame's paper middle inside its ring; on the list, under the row's unread dot.
      if (underAll) this.content.addAt(head, 0)
      else this.content.add(head)
    })
  }

  /** Empties the paper for a new fill; returns the fill's id. */
  private clear(): number {
    this.content.removeAll(true)
    return ++this.fillId
  }
}

/** Cuts a one-line text with "..." until it fits `width`. */
function fitWidth(text: Phaser.GameObjects.BitmapText, width: number): void {
  text.setText(cutToWidth(text.text, width, (candidate) => text.setText(candidate).width))
}
