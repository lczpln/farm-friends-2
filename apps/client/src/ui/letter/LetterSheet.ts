import type { CharacterBody, Letter, MailEntry, GiftMail, ReadMail } from '@ff2/shared'
import Phaser from 'phaser'
import { BUTTON_FONT_KEY, ICONS_KEY, TIMING } from '../../constants/entry'
import { LETTER_SCENE, letterSealScene, LETTER_ART } from '../../constants/entryArt'
import { SOUND } from '../../constants/audio'
import { MAILBOX, LETTER_DEPTH, LETTER_LOOK, LETTER_TEXT, unlockDetail } from '../../constants/mailbox'
import { BAG_SHEET, PAPER_LABEL, QUALITY_STAR_ICON, CONTINUE_MARK, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { GIFT_ICON } from '../../constants/gifts'
import { addSender } from '../gift/GiftOpening'
import type { FriendPortraits } from '../friends/FriendPortraits'
import { addTabPaper, tabTop } from '../kit/tabPaper'
import { MailHistory } from './MailHistory'
import { addIcon, iconFrame } from '../icons'
import { cutToWidth, letterDate, letterNews, letterPages, letterWords, senderName } from './letterText'
import { npcHead } from './npcHead'

/** What the sheet needs from the game. */
export interface LetterSheetParts {
  portraits: FriendPortraits
  body: () => CharacterBody
  /** The player's character name for the greeting, when known. */
  playerName: () => string | undefined
  play: (id: string) => void
  /** The sound of a letter opening (`carta`). */
  openSound: string
}

interface Listing {
  inbox: () => MailEntry[]
  onPick: (entry: MailEntry, back: (mail?: ReadMail) => void) => void
  tab: 'inbox' | 'archive'
  inboxPage: number
  archivePage: number
  advance?: boolean
}

/**
 * A letter from an NPC, or the list of kept letters, on the letter paper (#289, art #291). A letter rises and unfolds
 * from a flat strip: the sender's head in the round frame at the top left (cut from their look), the text in the
 * label ink, their name as a signature, and the seal at the bottom right with one icon per unlock. A tap anywhere turns
 * the page or folds the last one away. "Cartas" lays the kept letters on the same paper, newest first, a row each (head, line, date); a tap on a
 * row opens that letter.
 */
export class LetterSheet {
  private readonly dim: Phaser.GameObjects.Rectangle
  private readonly sheet: Phaser.GameObjects.Container
  private readonly behind: Phaser.GameObjects.Container
  /** The paper's top piece and its foot: a list shorter than the paper shows its top and bottom, the fold left out. */
  private readonly paper: Phaser.GameObjects.Image
  private readonly paperFoot: Phaser.GameObjects.Image
  /** Takes the taps on the paper's visible part. */
  private readonly paperHit: Phaser.GameObjects.Zone
  /** The paper's visible height now (the whole paper for a letter, fitted for a list). */
  private paperHeight = 0
  /** Blinks the close mark while a letter is on show. */
  private blink: Phaser.Time.TimerEvent | undefined
  /** What is drawn on the paper now (cleared for every letter or list page). */
  private readonly content: Phaser.GameObjects.Container
  private remaining: Letter[] = []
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
    this.dim
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => (this.listing ? this.close() : this.onPaperTap()))
    this.paper = scene.add.image(0, 0, LETTER_SCENE.paper).setOrigin(0.5, 0)
    this.paperFoot = scene.add.image(0, 0, LETTER_SCENE.paper).setOrigin(0.5, 1)
    this.paperHit = scene.add.zone(0, 0, this.paper.width, this.paper.height)
    this.paperHit
      .setScrollFactor(0)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.onPaperTap())
    this.behind = scene.add.container(0, 0)
    this.content = scene.add.container(0, 0)
    this.sheet = scene.add
      .container(0, 0, [this.behind, this.paper, this.paperFoot, this.paperHit, this.content])
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + LETTER_DEPTH.paper)
      .setVisible(false)
  }

  get isOpen(): boolean {
    return this.open
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return (
      gameObject === this.dim ||
      gameObject === this.paperHit ||
      this.content.exists(gameObject) ||
      gameObject.parentContainer?.parentContainer === this.content
    )
  }

  /** Opens one letter; `onClosed` runs when it is folded away. */
  showLetter(letter: Letter, onClosed: () => void): void {
    this.listing = undefined
    this.remaining = letterPages(letter)
    this.fillLetter(this.remaining.shift()!)
    this.unfold(onClosed)
  }

  remember(mail: ReadMail): void {
    this.history.remember(mail)
  }

  showList(inbox: Listing['inbox'], onPick: Listing['onPick']): void {
    this.listing = { inbox, onPick, tab: inbox().length ? 'inbox' : 'archive', inboxPage: 0, archivePage: 0 }
    this.unfold(undefined)
    this.fillList()
  }

  showReceipt(gift: GiftMail, back: () => void): void {
    this.listing = undefined
    this.clear()
    this.fitPaper(LETTER_LOOK.list.rowHeight * 4)
    const y = this.box.top + LETTER_LOOK.headAt.y
    const sender = this.scene.add.container(0, y)
    addSender(
      this.scene,
      this.parts.portraits,
      sender,
      gift.fromName,
      this.box.left + LETTER_LOOK.headAt.x,
      0,
      LETTER_LOOK.headRadius,
    )
    const name = this.scene.add
      .bitmapText(this.box.left + LETTER_LOOK.headAt.x * 2, 0, LABEL_FONT_KEY, LETTER_TEXT.from(gift.fromName))
      .setOrigin(0, 0.5)
    fitWidth(name, this.box.width - LETTER_LOOK.headAt.x * 2 - LETTER_LOOK.padding)
    sender.add(name)
    const box = addIcon(this.scene, -50, 4, GIFT_ICON.gift).setScale(2)
    const split = Math.round(box.height * 0.48)
    box.setCrop(0, split, box.width, box.height - split)
    const lid = addIcon(this.scene, -60, -6, GIFT_ICON.gift).setScale(2).setAngle(-20).setCrop(0, 0, box.width, split)
    this.content.add([sender, box, lid])
    this.addItem(gift, 28, 4, 1.5)
    this.stamp(LETTER_TEXT.stamp(letterDate(gift.readAt!)), 22, 66, 1)
    this.unfold(back)
  }

  /** Folds the sheet away. */
  close(): void {
    if (!this.open) return
    this.open = false
    this.remaining = []
    this.blink?.remove()
    this.blink = undefined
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
  private listing?: Listing
  private readonly history = new MailHistory()

  private onPaperTap(): void {
    // On the list, rows and arrows take their own taps; the paper around them does nothing.
    if (this.listing) return
    const next = this.remaining.shift()
    if (next) this.fillLetter(next)
    else this.close()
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
    const height = this.paperHeight
    return { left: -Math.round(width / 2), top: -Math.round(height / 2), width, height }
  }

  /**
   * Shows `height` px of paper around the sheet's middle: all of it, or its top and its foot cut to fit, each kept
   * clear of the fold, which is left out (a list is never taller than the paper less the fold).
   */
  private fitPaper(height: number): void {
    const whole = this.paper.height
    const shown = Math.min(height, whole)
    this.paperHeight = shown
    const top = -Math.round(shown / 2)
    this.paper.setY(top)
    this.paperFoot.setY(top + shown)
    this.paperHit.setSize(this.paper.width, shown).setY(0)
    ;(this.paperHit.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setSize(this.paper.width, shown)
    if (shown >= whole) {
      this.paper.setCrop()
      this.paperFoot.setVisible(false)
      return
    }
    const middle = Math.round(whole / 2)
    const topPart = Math.min(Math.ceil(shown / 2), middle)
    const footPart = shown - topPart
    this.paper.setCrop(0, 0, this.paper.width, topPart)
    this.paperFoot.setCrop(0, whole - footPart, this.paper.width, footPart).setVisible(true)
  }

  private fillLetter(letter: Letter): void {
    const fill = this.clear()
    this.fitPaper(this.paper.height)
    const look = LETTER_LOOK
    const { left, top, width, height } = this.box
    const headX = left + look.headAt.x
    const headY = top + look.headAt.y
    this.addHead(letter.from, headX, headY, look.headRadius, fill)
    const frame = this.scene.add.image(headX, headY, LETTER_SCENE.headFrame)
    const words = letterWords(letter, this.parts.playerName(), this.parts.body())
    const [greeting = '', ...body] = words.lines
    // The greeting beside the head; the body under it, down to the seal's row, its lines clear of the fold.
    const hello = this.scene.add
      .bitmapText(headX + Math.round(frame.width / 2) + look.gap, headY, LABEL_FONT_KEY, greeting)
      .setOrigin(0, 0.5)
    fitWidth(hello, left + width - look.padding - hello.x)
    const seal = this.addSeal(letter, left + width - look.sealFromCorner.x, top + height - look.sealFromCorner.y)
    const bodyTop = headY + Math.round(frame.height / 2) + look.gap
    const bodyBottom = seal.y - seal.height / 2 - look.gap
    const lines = this.layBody(body, left + look.padding, bodyTop, width - 2 * look.padding, bodyBottom)
    const signature = this.scene.add
      .bitmapText(seal.x - seal.width / 2 - look.signatureGap, seal.y, LABEL_FONT_KEY, words.signature)
      .setOrigin(1, 0.5)
    const mark = this.scene.add.bitmapText(left + look.padding, seal.y, LABEL_FONT_KEY, CONTINUE_MARK).setOrigin(0, 0.5)
    const room = signature.x - mark.x - mark.width - look.gap
    if (signature.width > room) signature.setScale(room / signature.width)
    this.blink = this.scene.time.addEvent({
      delay: TIMING.promptBlinkMs,
      loop: true,
      callback: () => mark.setVisible(!mark.visible),
    })
    this.content.add([frame, hello, ...lines, signature, mark])
  }

  /**
   * The letter's paragraphs wrapped to `width` from `y` down, a blank line between them; a line that would touch the
   * paper's fold goes under it. When that runs past `bottom`, the blank lines go first.
   */
  private layBody(
    paragraphs: readonly string[],
    x: number,
    y: number,
    width: number,
    bottom: number,
  ): Phaser.GameObjects.BitmapText[] {
    const wrapped = paragraphs.map((paragraph) => {
      const probe = this.scene.add.bitmapText(0, 0, LABEL_FONT_KEY, paragraph).setMaxWidth(width)
      const lines = probe.getTextBounds().wrappedText.split('\n')
      probe.destroy()
      return lines
    })
    const lineStep = this.lineStep()
    const { band, clear } = LETTER_LOOK.fold
    const foldTop = -clear
    const foldBottom = band + clear
    const place = (blankBetween: boolean): { text: string; y: number }[] => {
      const placed: { text: string; y: number }[] = []
      let lineY = y
      wrapped.forEach((lines, i) => {
        if (i > 0 && blankBetween) lineY += lineStep
        for (const text of lines) {
          if (lineY < foldBottom && lineY + lineStep > foldTop) lineY = foldBottom
          placed.push({ text, y: lineY })
          lineY += lineStep
        }
      })
      return placed
    }
    let placed = place(true)
    const last = placed.at(-1)
    if (last && last.y + lineStep > bottom) placed = place(false)
    return placed.map((line) => this.scene.add.bitmapText(x, line.y, LABEL_FONT_KEY, line.text))
  }

  /** How far apart two lines of the label font stand. */
  private lineStep(): number {
    const probe = this.scene.add.bitmapText(0, 0, LABEL_FONT_KEY, 'A\nA')
    const one = this.scene.add.bitmapText(0, 0, LABEL_FONT_KEY, 'A')
    const step = probe.height - one.height
    probe.destroy()
    one.destroy()
    return step
  }

  /** The seal at (x, y) with one icon per unlock, side by side (none when the letter unlocks nothing). */
  private addSeal(letter: Letter, x: number, y: number): Phaser.GameObjects.Image {
    const icons = letter.unlocks.slice(0, LETTER_ART.maxSealIcons)
    const step = LETTER_LOOK.sealIconStep
    // Keep the right edge of a wider seal inside the paper.
    if (icons.length > 1) x -= ((icons.length - 1) * step) / 2
    const seal = this.scene.add.image(x, y, letterSealScene(Math.max(1, icons.length)))
    this.content.add(seal)
    const first = x - ((icons.length - 1) * step) / 2
    icons.forEach((unlock, i) => {
      const iconX = Math.round(first + i * step)
      this.content.add(this.scene.add.image(iconX, y, ICONS_KEY, iconFrame(this.scene, unlockDetail(unlock).icon)))
    })
    return seal
  }

  private fillList(slide = false, moved?: { entry: MailEntry; row: number }): void {
    const listing = this.listing
    if (!listing || !this.open) return
    const fill = this.clear()
    const { list, padding } = LETTER_LOOK
    const archive = listing.tab === 'archive'
    const inbox = listing.inbox()
    const entries = archive ? this.history.entries : inbox
    const pages = Math.max(1, Math.ceil(entries.length / list.rows))
    const key = archive ? 'archivePage' : 'inboxPage'
    if (archive && listing.advance && !this.history.failed && !this.history.loading) {
      if (listing.archivePage + 1 < pages) listing.archivePage++
      listing.advance = false
    }
    listing[key] = Math.min(listing[key], pages - 1)
    const page = listing[key]
    if (archive && !this.history.loading && !this.history.failed && this.history.next !== null && page >= pages - 2)
      this.loadPage()
    const failedPage = archive && this.history.failed && listing.advance
    const shown = failedPage ? [] : entries.slice(page * list.rows, (page + 1) * list.rows)
    this.fitPaper(list.top + list.rows * list.rowHeight + padding)
    const { left, top, width } = this.box
    const title = this.scene.add
      .bitmapText(0, top + padding, BUTTON_FONT_KEY, LETTER_TEXT.listTitle)
      .setOrigin(0.5, 0)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(LETTER_LOOK.ink)
    this.content.add(title)
    const { padX, iconGap, gap: tabGap } = BAG_SHEET.tab
    const closedWidth = 2 * padX + PAPER_LABEL.iconSize
    const titleSpace = width - 2 * closedWidth - tabGap - iconGap
    const inboxTab = this.tab(listing, 'inbox', left, titleSpace, inbox.length)
    const readTab = this.tab(listing, 'archive', left + inboxTab.width + tabGap, titleSpace, 0)
    const rowY = (i: number) => top + list.top + list.rowHeight * (i + 0.5)
    const rowStart = this.content.length
    shown.forEach((entry, i) => {
      const tap = () => {
        if (!this.open) return
        this.close()
        this.listing = undefined
        listing.onPick(entry, (mail) => {
          if (mail) this.remember(mail)
          this.listing = listing
          this.unfold(undefined)
          this.fillList(false, mail ? { entry, row: i } : undefined)
        })
      }
      if (entry.kind === 'gift') this.addGiftRow(entry, rowY(i), tap)
      else this.addRow(entry, left, rowY(i), width, fill, tap)
    })
    if (!shown.length) {
      if (archive && this.history.loading) {
        for (let i = 0; i < list.rows; i++)
          this.content.add(
            this.scene.add.rectangle(
              0,
              rowY(i),
              width - 2 * padding,
              list.rowHeight - list.rowShade.gap,
              LETTER_LOOK.ink,
              list.rowShade.alpha,
            ),
          )
      } else {
        const message = archive ? (this.history.failed ? LETTER_TEXT.failed : LETTER_TEXT.emptyRead) : LETTER_TEXT.empty
        const text = this.scene.add.bitmapText(0, 0, LABEL_FONT_KEY, message).setOrigin(0.5)
        text.setScale(Math.min(1, (width - 2 * padding) / text.width))
        this.content.add(text)
      }
    }
    if (slide) {
      for (const object of this.content.list.slice(rowStart)) {
        const part = object as Phaser.GameObjects.Image
        const x = part.x
        part.x += archive ? padding : -padding
        this.scene.tweens.add({ targets: part, x, ease: 'Quad.easeOut', duration: list.switchMs })
      }
    }
    if (pages > 1 || (archive && this.history.next !== null)) this.addArrows(listing, pages, title.y + title.height / 2)
    if (moved) {
      const proxy = this.scene.add.container(0, rowY(moved.row))
      const label = moved.entry.kind === 'gift' ? LETTER_TEXT.gift(moved.entry.fromName) : senderName(moved.entry)
      const text = this.scene.add.bitmapText(0, 0, LABEL_FONT_KEY, label).setOrigin(0.5)
      fitWidth(text, width - 2 * padding)
      proxy.add([this.scene.add.rectangle(0, 0, width - 2 * padding, list.rowHeight, 0xf9dfb7), text])
      this.content.add(proxy)
      this.scene.tweens.add({
        targets: proxy,
        x: readTab.x,
        y: readTab.y,
        scale: 0.2,
        alpha: 0,
        delay: LETTER_LOOK.motion.inMs,
        duration: list.switchMs * 2,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (!readTab.active) return
          this.scene.tweens.add({
            targets: readTab,
            y: readTab.y - BAG_SHEET.tab.closedDrop,
            duration: MAILBOX.hop.stretchMs,
            yoyo: true,
          })
        },
      })
    }
  }

  private loadPage(): void {
    if (this.history.loading) return
    void this.history.load().then(() => {
      if (this.sheet.active && this.listing?.tab === 'archive' && this.open) this.fillList()
    })
  }

  private tab(
    listing: Listing,
    id: Listing['tab'],
    left: number,
    titleSpace: number,
    count: number,
  ): Phaser.GameObjects.Container {
    const active = listing.tab === id
    const { padX, iconGap } = BAG_SHEET.tab
    const size = PAPER_LABEL.iconSize
    const text = this.scene.add.bitmapText(padX + size + iconGap, 0, LABEL_FONT_KEY, LETTER_TEXT[id]).setOrigin(0, 0.5)
    text.setScale(LETTER_LOOK.list.tabScale).setVisible(active)
    const width = 2 * padX + size + (active ? iconGap + Math.min(titleSpace, Math.ceil(text.displayWidth)) : 0)
    const top = tabTop(this.scene, this.box.top, active)
    const middle = Math.round((tabTop(this.scene, this.box.top, false) + this.box.top) / 2)
    const tab = this.scene.add.container(left + Math.round(width / 2), middle).setSize(width, this.box.top - top)
    const x = left - tab.x
    const bg = addTabPaper(this.scene, active, width)
    if (active) tab.add(bg.setPosition(x, top - middle))
    else this.behind.add(bg.setPosition(left, top))
    const hit = this.scene.add.rectangle(left, top, width, this.box.top - top, 0, 0).setOrigin(0)
    hit
      .setScrollFactor(0)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        if (active) return
        listing.tab = id
        this.parts.play(SOUND.tap)
        this.fillList(true)
      })
    text.x += x
    const iconX = x + padX + size / 2
    tab.add([addIcon(this.scene, iconX, 0, 'carta'), text])
    if (id === 'archive') {
      tab.add(
        addIcon(this.scene, iconX + size / 4, size / 4, 'confirmar')
          .setScale(0.6)
          .setTint(0x397c43),
      )
    }
    if (count) {
      const { pipRadius: r, pipMaxWidth } = LETTER_LOOK.list
      const amount = this.scene.add.bitmapText(0, 0, BUTTON_FONT_KEY, count > 99 ? '99+' : String(count)).setOrigin(0.5)
      amount.setScale(Math.min(0.5, (pipMaxWidth - iconGap) / amount.width))
      const w = Math.max(2 * r, Math.ceil(amount.displayWidth + iconGap))
      const pip = this.scene.add.container(iconX + size / 2 - w / 2, size / 2 - r)
      const band = this.scene.add.graphics().fillStyle(LETTER_LOOK.list.unreadDot.colour).lineStyle(1, LETTER_LOOK.ink)
      band.fillRoundedRect(-w / 2, -r, w, 2 * r, r).strokeRoundedRect(-w / 2, -r, w, 2 * r, r)
      pip.add([band, amount])
      tab.add(pip)
    }
    this.content.add([tab, hit])
    return tab
  }

  private addGiftRow(gift: GiftMail, y: number, onTap: () => void): void {
    const { list, padding, gap } = LETTER_LOOK
    const { left, width } = this.box
    const hit = this.scene.add.rectangle(
      0,
      y,
      width - 2 * padding,
      list.rowHeight - list.rowShade.gap,
      LETTER_LOOK.ink,
      list.rowShade.alpha,
    )
    hit.setScrollFactor(0).setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
    this.content.add(hit)
    const x = left + padding + list.headRadius
    const start = x + list.headRadius + gap
    const available = width / 2 - padding - start
    const name = this.scene.add
      .bitmapText(start, y - list.lineGap / 2, LABEL_FONT_KEY, LETTER_TEXT.gift(gift.fromName))
      .setOrigin(0, 1)
    const date = this.scene.add.bitmapText(start, y + list.lineGap / 2, LABEL_FONT_KEY, letterDate(gift.receivedAt))
    this.content.add([name, date])
    if (gift.readAt === null) {
      this.content.add(addIcon(this.scene, x, y, GIFT_ICON.gift))
      name.setScale(Math.min(1, available / name.width))
    } else {
      const portrait = this.scene.add.container(x, y)
      this.content.add(portrait)
      addSender(this.scene, this.parts.portraits, portrait, gift.fromName, 0, 0, list.headRadius)
      date
        .setOrigin(1, 1)
        .setPosition(width / 2 - padding, y - list.lineGap / 2)
        .setScale(0.75)
      name.setScale(Math.min(1, (available - date.displayWidth - gap) / name.width))
      this.addItem(gift, start + gap, y + list.rowHeight / 4, 0.65)
      this.stamp(LETTER_TEXT.collected, width / 2 - padding - 38, y + list.rowHeight / 4, 0.7)
    }
  }

  private addItem(gift: GiftMail, x: number, y: number, scale: number): void {
    const item = addIcon(this.scene, x, y, gift.itemId).setScale(scale)
    const amount = this.scene.add
      .bitmapText(x + item.displayWidth / 2 + 4, y, LABEL_FONT_KEY, String(gift.qty))
      .setOrigin(0, 0.5)
    this.content.add([item, amount])
    for (let i = 0; i < gift.quality; i++)
      this.content.add(addIcon(this.scene, amount.x + amount.width + 8 + i * 10, y, QUALITY_STAR_ICON).setScale(0.4))
  }

  private stamp(text: string, x: number, y: number, scale: number): void {
    const { stampAngle, stampColour } = LETTER_LOOK.list
    const label = this.scene.add
      .bitmapText(0, 0, LABEL_FONT_KEY, text)
      .setOrigin(0.5)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(stampColour)
    const mark = this.scene.add.rectangle(0, 0, label.width + 10, label.height + 4).setStrokeStyle(2, stampColour)
    this.content.add(this.scene.add.container(x, y, [mark, label]).setAngle(stampAngle).setScale(scale))
  }

  /** One kept letter: the sender's head (a red dot while unread), their name and the date, the news; tappable. */
  private addRow(letter: Letter, left: number, y: number, width: number, fill: number, onTap: () => void): void {
    const { list, padding, gap } = LETTER_LOOK
    // A light ink band: where to tap (fill alpha only, so it keeps its input).
    const hit = this.scene.add
      .rectangle(0, y, width - 2 * padding, list.rowHeight - list.rowShade.gap, LETTER_LOOK.ink, list.rowShade.alpha)
      .setScrollFactor(0)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
    this.content.add(hit)
    const headX = left + padding + list.headRadius
    // The head over the band; while unread, a small red dot over the head's upper right, like a pip.
    const at = Math.round(list.headRadius * Math.SQRT1_2)
    const size = list.unreadDot.size
    const dot = this.scene.add
      .rectangle(headX + at, y - at, size, size, list.unreadDot.colour)
      .setVisible(letter.readAt === null)
    this.content.add(dot)
    this.addHead(letter.from, headX, y, list.headRadius, fill, dot)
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

  /** Page arrows at the paper's sides on the title's line (`y` is its middle). */
  private addArrows(listing: NonNullable<LetterSheet['listing']>, pages: number, y: number): void {
    const { list, padding } = LETTER_LOOK
    const { left, width } = this.box
    const turn = (step: number) => {
      this.parts.play(SOUND.tap)
      if (
        listing.tab === 'archive' &&
        ((this.history.failed && !this.history.entries.length) ||
          (step > 0 && listing.archivePage === pages - 1 && this.history.next !== null))
      ) {
        listing.advance = this.history.entries.length > 0
        this.scene.tweens.add({ targets: next, angle: 12, yoyo: true, repeat: 1, duration: list.switchMs / 2 })
        this.loadPage()
        return
      }
      listing.advance = false
      const key = listing.tab === 'archive' ? 'archivePage' : 'inboxPage'
      listing[key] = (listing[key] + step + pages) % pages
      this.fillList()
    }
    const back = this.scene.add.image(left + padding, y, ICONS_KEY, iconFrame(this.scene, list.arrowIcons.back))
    const next = this.scene.add.image(left + width - padding, y, ICONS_KEY, iconFrame(this.scene, list.arrowIcons.next))
    back
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => turn(-1))
    next
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => turn(1))
    this.content.add([back, next])
  }

  /** The sender's head at (x, y) once cut from their look (it may take a moment the first time). */
  /** `under`: the head goes just under it (a row's unread dot); else on top of what is there. */
  private addHead(
    from: string,
    x: number,
    y: number,
    radius: number,
    fill: number,
    under?: Phaser.GameObjects.GameObject,
  ): void {
    void npcHead(this.scene, from, radius, LETTER_LOOK.headFocusBelowHead).then((key) => {
      if (!key || fill !== this.fillId || !this.sheet.active) return
      const head = this.scene.add.image(x, y, key)
      // On a letter, over the frame's paper middle inside its ring; on the list, under the row's unread dot.
      if (under && this.content.exists(under)) this.content.addAt(head, this.content.getIndex(under))
      else this.content.add(head)
    })
  }

  /** Empties the paper for a new fill; returns the fill's id. */
  private clear(): number {
    this.blink?.remove()
    this.blink = undefined
    this.behind.removeAll(true)
    this.content.removeAll(true)
    return ++this.fillId
  }
}

/** Cuts a one-line text with "..." until it fits `width`. */
function fitWidth(text: Phaser.GameObjects.BitmapText, width: number): void {
  text.setText(cutToWidth(text.text, width, (candidate) => text.setText(candidate).width))
}
