import {
  fishItemId,
  fishOf,
  letterNews,
  type CharacterBody,
  type Letter,
  type MailEntry,
  type GiftMail,
  type ReadMail,
} from '@ff2/shared'
import Phaser from 'phaser'
import {
  BUTTON_FONT_KEY,
  COUNT_FONT_KEY,
  HUD_FONT_KEY,
  NAME_FONT_KEY,
  ICONS_KEY,
  PLAQUE_FONT_KEY,
  TIMING,
} from '../../constants/entry'
import { FRIENDS_SCENE, ICON_CELL_PX, LETTER_SCENE, letterSealScene, LETTER_ART } from '../../constants/entryArt'
import { SOUND } from '../../constants/audio'
import { MAILBOX, LETTER_DEPTH, LETTER_LOOK, LETTER_TEXT, unlockDetail } from '../../constants/mailbox'
import {
  BAG_SHEET,
  PAPER_LABEL,
  QUALITY_STAR_ICON,
  CONTINUE_MARK,
  LABEL_FONT_INFO_KEY,
  LABEL_FONT_KEY,
  UI_DEPTH,
} from '../../constants/ui'
import { GIFT_ICON } from '../../constants/gifts'
import { addSender } from '../gift/GiftOpening'
import type { FriendPortraits } from '../friends/FriendPortraits'
import { addTabPaper, tabTop } from '../kit/tabPaper'
import type { BagPanel } from '../BagPanel'
import { FlyingIcons } from '../kit/FlyingIcons'
import { parcelFlights, flyParcel, type ParcelFlight } from './parcelFlights'
import { MailHistory } from './MailHistory'
import { addIcon, iconFrame } from '../icons'
import {
  cutToWidth,
  isCollected,
  letterDate,
  letterPages,
  letterWords,
  mailStamp,
  parcelLook,
  senderName,
} from './letterText'
import { npcHead } from './npcHead'
import { fontMetrics } from '../atelierFont'
import { centreInkOn, inkBox } from '../textInk'

/** What the sheet needs from the game. */
export interface LetterSheetParts {
  portraits: FriendPortraits
  body: () => CharacterBody
  /** The player's character name for the greeting, when known. */
  playerName: () => string | undefined
  play: (id: string) => void
  /** The sound of a letter opening (`carta`). */
  openSound: string
  bag: Pick<BagPanel, 'buttonCentre' | 'pulseButton'>
  claim: (id: string, itemId: string | undefined, done: (confirmed?: Letter) => void) => void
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
  private readonly flying: FlyingIcons
  private collecting = false
  private ignorePaperUntil = 0
  private claimButton?: Phaser.GameObjects.NineSlice
  claimCentre() {
    if (this.collecting || !this.open || !this.claimButton?.active || this.sheet.scaleY !== 1) return null
    const { x, y } = this.sheet
    return { x: x + this.claimButton.x, y: y + this.claimButton.y }
  }
  private open = false
  private onClosed: (() => void) | undefined
  /** Bumped on every fill, so a head that loads late never lands on another letter. */
  private fillId = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly parts: LetterSheetParts,
  ) {
    this.flying = new FlyingIcons(scene, UI_DEPTH + LETTER_DEPTH.paper + 2)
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

  /** The dimmer still intercepts taps as the paper folds. Scripted checks wait for it to leave. */
  get isVisible(): boolean {
    return this.dim.visible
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
      .bitmapText(this.box.left + LETTER_LOOK.headAt.x * 2, 0, LABEL_FONT_KEY, LETTER_TEXT.gift(gift.fromName, '\n'))
      .setOrigin(0, 0.5)
    name.setScale(Math.min(1, (this.box.width - LETTER_LOOK.headAt.x * 2 - LETTER_LOOK.padding) / name.width))
    sender.add(name)
    const box = addIcon(this.scene, -50, 4, GIFT_ICON.gift).setScale(2)
    const split = Math.round(box.height * 0.48)
    box.setCrop(0, split, box.width, box.height - split)
    const lid = addIcon(this.scene, -60, -6, GIFT_ICON.gift).setScale(2).setAngle(-20).setCrop(0, 0, box.width, split)
    this.content.add([sender, box, lid])
    this.addItem(gift, 28, 4, 1.5)
    this.stamp(mailStamp(gift)!.full, 22, 66, 1)
    this.unfold(back)
  }

  /** Folds the sheet away. */
  close(): void {
    if (this.collecting || !this.open) return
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
    if (this.collecting || this.listing || this.scene.time.now < this.ignorePaperUntil) return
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

  private fillLetter(letter: Letter, page = 0, picked: readonly ParcelFlight[] = []): void {
    const fill = this.clear()
    this.fitPaper(this.paper.height)
    const look = LETTER_LOOK
    const { left, top, width, height } = this.box
    const several = !!letter.attachments && letter.attachments.length > 1
    const headY = top + look.headAt.y
    const frame = this.scene.add.image(0, headY, LETTER_SCENE.headFrame)
    const margin = letter.attachments ? look.parcel.margin : look.padding
    const headX = left + (letter.attachments ? look.parcel.margin + Math.round(frame.width / 2) : look.headAt.x)
    frame.setX(headX)
    this.addHead(letter.from, headX, headY, look.headRadius, fill)
    if (several) {
      this.content.add(frame)
      this.fillOrder(letter, page, frame, picked)
      return
    }
    const words = letterWords(letter, this.parts.playerName(), this.parts.body())
    const [greeting = '', ...body] = words.lines
    // The greeting beside the head; the body under it, down to the seal's row, its lines clear of the fold.
    const hello = this.scene.add
      .bitmapText(headX + Math.round(frame.width / 2) + look.gap, headY, LABEL_FONT_KEY, greeting)
      .setOrigin(0, 0.5)
    fitWidth(hello, left + width - margin - hello.x)
    if (!isCollected(letter)) {
      const stamp = mailStamp(letter)
      if (stamp) {
        const { greetingY, x, y, scale } = look.list.readStamp
        hello.setY(headY + greetingY)
        this.stamp(stamp.full, x, headY + y, scale)
      }
    }
    const seal = this.addSeal(letter, left + width - look.sealFromCorner.x, top + height - look.sealFromCorner.y)
    if (letter.attachments) seal.setX(left + width - margin - Math.round(seal.width / 2))
    const bodyTop = headY + Math.round(frame.height / 2) + look.gap
    const bodyBottom = seal.y - seal.height / 2 - look.gap
    const lines = this.layBody(body, left + margin, bodyTop, width - 2 * margin, bodyBottom)
    const signature = this.scene.add
      .bitmapText(seal.x - seal.width / 2 - look.signatureGap, seal.y, LABEL_FONT_KEY, words.signature)
      .setOrigin(1, 0.5)
    const mark = this.scene.add.bitmapText(left + margin, seal.y, LABEL_FONT_KEY, CONTINUE_MARK).setOrigin(0, 0.5)
    const room = signature.x - mark.x - mark.width - look.gap
    if (signature.width > room) signature.setScale(room / signature.width)
    this.blink = this.scene.time.addEvent({
      delay: TIMING.promptBlinkMs,
      loop: true,
      callback: () => mark.setVisible(!mark.visible),
    })
    this.content.add([frame, hello, ...lines, signature, mark])
    if (letter.attachments?.[0]) {
      if (!picked.length) this.content.add(addIcon(this.scene, seal.x, seal.y, parcelLook(letter.attachments[0]).icon))
      this.addParcel(letter)
    }
  }

  private addParcel(letter: Letter): void {
    const { underText, y: middle, width: wide, height } = LETTER_LOOK.parcel
    const { x, y, width } = letter.championship ? underText : { x: 0, y: middle, width: wide }
    const stamp = mailStamp(letter)
    if (stamp) {
      this.stamp(stamp.full, x, y, 1)
      return
    }
    this.addClaimButton(letter, x, y, width, height, LETTER_TEXT.claim)
  }

  private fillOrder(
    letter: Letter,
    page: number,
    head: Phaser.GameObjects.Image,
    picked: readonly ParcelFlight[] = [],
  ): void {
    const look = LETTER_LOOK.parcel
    const rows = letter.attachments!
    const size = look.rowY.length
    const pages = Math.ceil(rows.length / size)
    const left = this.box.left + look.margin
    const right = -left
    const write = (x: number, y: number, line: string) => {
      const label = this.scene.add.bitmapText(x, y, LABEL_FONT_KEY, line).setOrigin(0, 0.5)
      this.content.add(label)
      return label
    }
    const headerX = head.x + Math.round(head.width / 2) + LETTER_LOOK.gap
    write(headerX, head.y - 10, senderName(letter))
    write(headerX, head.y + 10, letterNews(letter))
    const actionX = right - look.actionWidth / 2
    rows.slice(page * size, (page + 1) * size).forEach((row, i) => {
      const y = look.rowY[i]!
      const { icon, name, count } = parcelLook(row)
      const item = this.addParcelItem(left, y, icon, count)
      const nameX = left + item.width + look.nameGap
      this.layName(write(nameX, y, name), y)
      if (row.claimedAt !== undefined) {
        const { padding, lift, startScale, durationMs } = look.stamp
        const taken = LETTER_TEXT.taken.toLocaleUpperCase('pt-BR')
        const mark = this.stamp(taken, actionX, y, 1, { font: NAME_FONT_KEY, padding })
        // Wider than the plank it replaces: it keeps to the margin, off the name.
        mark.setX(right - Math.ceil(mark.getBounds().width / 2))
        // Only the row that just landed. Reopening or paging never replays the stamp.
        const flight = picked.findIndex((f) => f.itemId === row.itemId)
        if (flight >= 0) {
          mark
            .setScale(startScale)
            .setY(y - lift)
            .setVisible(false)
          this.scene.tweens.add({
            targets: mark,
            y,
            scale: 1,
            delay: flight * look.staggerMs,
            onStart: () => {
              item.setVisible(false)
              mark.setVisible(true)
            },
            duration: durationMs,
            ease: 'Back.easeOut',
          })
          mark.once(Phaser.GameObjects.Events.DESTROY, () => this.scene.tweens.killTweensOf(mark))
        }
        this.content.add(
          this.scene.add.zone(actionX, y, look.actionWidth, look.actionHeight).setScrollFactor(0).setInteractive(),
        )
      } else
        this.addClaimButton(
          letter,
          actionX,
          y,
          look.actionWidth,
          look.actionHeight,
          LETTER_TEXT.claim,
          page,
          row.itemId,
        )
    })
    if (pages > 1) {
      if (picked.some((f) => f.source === 'envelope')) this.content.add(addIcon(this.scene, 0, look.pageY, 'carta'))
      else centreInkOn(write(0, look.pageY, page + 1 + ' / ' + pages), 0, look.pageY)
      for (const dir of [-1, 1]) {
        const icon = dir < 0 ? LETTER_LOOK.list.arrowIcons.back : LETTER_LOOK.list.arrowIcons.next
        this.content.add(addIcon(this.scene, dir * look.pageX, look.pageY, icon))
        const zone = this.scene.add.zone(dir * look.pageX, look.pageY, look.actionWidth, look.height)
        zone
          .setScrollFactor(0)
          .setInteractive()
          .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
            if (this.collecting) return
            this.parts.play(SOUND.tap)
            this.fillLetter(letter, (page + dir + pages) % pages)
          })
        this.content.add(zone)
      }
    }
    const stamp = mailStamp(letter)
    if (stamp) this.stamp(stamp.full, 0, look.controlY, 1)
    else this.addClaimButton(letter, 0, look.controlY, right - left, look.height, LETTER_TEXT.claimAll, page)
  }

  /** Breaks an item's name before its "de" ("Enxada / de cobre") and centres its lines on `y` by their capitals. */
  private layName(name: Phaser.GameObjects.BitmapText, y: number): void {
    const lines = name.text.replace(' de ', '\nde ')
    name.setLineSpacing(LETTER_LOOK.parcel.nameLineSpacing).setText(lines)
    const { base, capHeight } = fontMetrics(this.scene, LABEL_FONT_INFO_KEY)
    const steps = lines.split('\n').length - 1
    const block = capHeight + steps * (this.lineStep() + LETTER_LOOK.parcel.nameLineSpacing)
    name.setOrigin(0, 0).setY(Math.round(y - block / 2) - (base - capHeight))
  }

  /** An ordered item in its icon cell at the row's left, with how many of it in the corner, as in the Bolsa. */
  private addParcelItem(left: number, y: number, iconId: string, count?: number): Phaser.GameObjects.Container {
    const icon = addIcon(this.scene, 0, 0, iconId)
    const item = this.scene.add.container(left + icon.width / 2, y, [icon]).setSize(icon.width, icon.height)
    if (count !== undefined) {
      const digits = this.scene.add.bitmapText(0, 0, COUNT_FONT_KEY, String(count))
      const ink = inkBox(digits)!
      item.add(digits.setPosition(icon.width / 2 - ink.right, icon.height / 2 - ink.bottom))
    }
    this.content.add(item)
    return item
  }

  private addClaimButton(
    letter: Letter,
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    page = 0,
    itemId?: string,
  ): void {
    const flights = parcelFlights(letter, page, itemId)
    const { edge } = LETTER_LOOK.parcel
    const button = this.scene.add.nineslice(
      x,
      y,
      FRIENDS_SCENE.askButton,
      undefined,
      width,
      height,
      edge,
      edge,
      edge,
      edge,
    )
    // A row's plank is small: its word goes in the plaques' small capitals, never squeezed.
    const word = (line: string) => (itemId ? line.toLocaleUpperCase('pt-BR') : line)
    const text = this.scene.add.bitmapText(x, y, itemId ? PLAQUE_FONT_KEY : HUD_FONT_KEY, word(label))
    centreInkOn(text, x, y)
    button
      .setScrollFactor(0)
      .setInteractive()
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        if (!this.open || this.collecting || !flights.length || this.sheet.scaleY !== 1) return
        this.collecting = true
        this.parts.claim(letter.id, itemId, (confirmed) => {
          if (confirmed) {
            this.deliver(confirmed, page, flights)
            return
          }
          this.collecting = false
          this.parts.play(SOUND.denied)
          const why = itemId
            ? LETTER_TEXT.noRoom
            : letter.attachments!.length > 1
              ? LETTER_TEXT.notEnoughRoom
              : LETTER_TEXT.full
          centreInkOn(text.setText(word(why)), x, y)
        })
      })
    if (!itemId) this.claimButton = button
    this.content.add([button, text])
  }

  private deliver(receipt: Letter, page: number, flights: readonly ParcelFlight[]): void {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.parts.play(SOUND.tap)
    this.ignorePaperUntil = this.scene.time.now + LETTER_LOOK.parcel.doubleTapMs
    this.fillLetter(receipt, page, reduced ? [] : flights)
    const landed = () => {
      this.collecting = false
      this.parts.bag.pulseButton(reduced)
      this.parts.play(SOUND.toolStowed)
      if (receipt.claimedAt !== undefined) this.close()
      else if (!reduced) this.fillLetter(receipt, page)
    }
    if (reduced) return landed()
    const { left, top, width, height } = this.box
    const seal = { x: left + width - LETTER_LOOK.sealFromCorner.x, y: top + height - LETTER_LOOK.sealFromCorner.y }
    const rowX = left + LETTER_LOOK.parcel.margin + ICON_CELL_PX / 2
    flyParcel(this.flying, flights, this.sheet, { seal, rowX }, () => this.parts.bag.buttonCentre(), landed)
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

  /** The seal at (x, y) with one icon per unlock, side by side, or the championship's fish of the week (#930). */
  private addSeal(letter: Letter, x: number, y: number): Phaser.GameObjects.Image {
    const icons = letter.unlocks.slice(0, LETTER_ART.maxSealIcons)
    const step = LETTER_LOOK.sealIconStep
    // Keep the right edge of a wider seal inside the paper.
    if (icons.length > 1) x -= ((icons.length - 1) * step) / 2
    const seal = this.scene.add.image(x, y, letterSealScene(Math.max(1, icons.length)))
    this.content.add(seal)
    if (letter.championship && !letter.attachments)
      this.content.add(addIcon(this.scene, x, y, fishItemId(fishOf(letter.championship.fishId)!)))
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
      .bitmapText(
        start,
        y - list.lineGap / 2,
        LABEL_FONT_KEY,
        gift.readAt === null ? LETTER_TEXT.gift(gift.fromName) : gift.fromName,
      )
      .setOrigin(0, 1)
    this.content.add(name)
    if (gift.readAt === null) {
      this.content.add(addIcon(this.scene, x, y, GIFT_ICON.gift))
      this.content.add(
        this.scene.add.bitmapText(start, y + list.lineGap / 2, LABEL_FONT_KEY, letterDate(gift.receivedAt)),
      )
      name.setScale(Math.min(1, available / name.width))
    } else {
      const portrait = this.scene.add.container(x, y)
      this.content.add(portrait)
      addSender(this.scene, this.parts.portraits, portrait, gift.fromName, 0, 0, list.headRadius)
      this.alignRowName(name, gift)
      this.addItem(gift, start + gap, y + list.rowHeight / 4, 0.65)
      this.rowStamp(gift, y + list.rowHeight / 4)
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

  /** Keep the sender intact, align the arrival date over the status stamp. */
  private alignRowName(name: Phaser.GameObjects.BitmapText, entry: MailEntry): void {
    const right = this.box.width / 2 - LETTER_LOOK.padding
    const date = this.scene.add
      .bitmapText(right, name.y, LABEL_FONT_KEY, letterDate(entry.receivedAt))
      .setOrigin(1, 1)
      .setScale(0.75)
    this.content.add(date)
    name.setScale(Math.min(1, (right - name.x - date.displayWidth - LETTER_LOOK.gap) / name.width))
  }

  private rowStamp(entry: MailEntry, y: number): number {
    const stamp = mailStamp(entry)
    if (!stamp) return 0
    const { readInset, inset: collectedInset, scale } = LETTER_LOOK.list.rowStamp
    const inset = isCollected(entry) ? collectedInset : readInset
    this.stamp(stamp.short, this.box.width / 2 - LETTER_LOOK.padding - inset, y, scale)
    return 2 * inset
  }

  private stamp(
    text: string,
    x: number,
    y: number,
    scale: number,
    { font, padding } = { font: LABEL_FONT_KEY, padding: LETTER_LOOK.list.stampPadding as { x: number; y: number } },
  ): Phaser.GameObjects.Container {
    const { stampAngle, stampColour } = LETTER_LOOK.list
    const label = this.scene.add
      .bitmapText(0, 0, font, text)
      .setOrigin(0.5)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(stampColour)
    const mark = this.scene.add
      .rectangle(0, 0, label.width + padding.x * 2, label.height + padding.y * 2)
      .setStrokeStyle(2, stampColour)
    const imprint = this.scene.add.container(x, y, [mark, label]).setAngle(stampAngle).setScale(scale)
    this.content.add(imprint)
    return imprint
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
    // Only the preview can be shortened.
    const textLeft = headX + list.headRadius + gap
    const room = left + width - padding - textLeft
    const name = this.scene.add
      .bitmapText(
        textLeft,
        y - list.lineGap / 2,
        LABEL_FONT_KEY,
        letter.attachments && letter.claimedAt === undefined
          ? senderName(letter) + ' - ' + LETTER_TEXT.claim
          : senderName(letter),
      )
      .setOrigin(0, 1)
    this.alignRowName(name, letter)
    const line = this.scene.add.bitmapText(textLeft, y + list.lineGap / 2, LABEL_FONT_KEY, letterNews(letter))
    const stampWidth = this.rowStamp(letter, y + list.rowHeight / 4)
    fitWidth(line, room - (stampWidth ? stampWidth + gap : 0))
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
