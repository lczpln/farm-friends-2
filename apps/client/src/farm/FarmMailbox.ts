import {
  hasUnreadLetters,
  giftMail,
  unreadLetters,
  type Letter,
  type MailEntry,
  type ReadMail,
  type PlayerDoc,
  type GiftMail,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { BagPanel } from '../ui/BagPanel'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { GiftOpening } from '../ui/gift/GiftOpening'
import { FriendPortraits } from '../ui/friends/FriendPortraits'
import { SOUND } from '../constants/audio'
import type { PlayerStore } from '../state/PlayerStore'
import { LetterSheet } from '../ui/letter/LetterSheet'
import type { FarmSession } from './FarmSession'
import { claimDelivery } from './claimDelivery'
import { MailboxSigns } from './MailboxSigns'

export interface FarmMailboxParts {
  scene: Phaser.Scene
  session: FarmSession
  store: PlayerStore
  /** The mailbox piece on the map, when the map has one. */
  image: Phaser.GameObjects.Image | undefined
  bag: BagPanel
  toScreen: (world: ScreenPoint) => ScreenPoint
  bagFull: (x: number, y: number) => void
  playerName: () => string | undefined
  play: (id: string) => void
}

/**
 * The owner's mailbox (#289): its signs follow the doc (flag, balloon, the Bolsa's envelope pip), "Ler" opens the
 * newest unread letter and then each next one, "Cartas" lists the kept letters. A letter counts as read when it is
 * folded away, so the balloon pops on the farm, not under the sheet.
 */
export class FarmMailbox {
  private stopClaim?: () => void
  private receipt?: ReadMail
  private readonly signs: MailboxSigns | undefined
  private readonly gift: GiftOpening
  private readonly sheet: LetterSheet
  private readonly stopWatching: () => void

  constructor(private readonly parts: FarmMailboxParts) {
    const { scene, store, image } = parts
    this.signs = image ? new MailboxSigns(scene, image) : undefined
    const portraits = new FriendPortraits(scene)
    this.gift = new GiftOpening(scene, parts, portraits)
    this.sheet = new LetterSheet(scene, {
      portraits,
      body: () => store.doc.look.body,
      playerName: parts.playerName,
      play: parts.play,
      openSound: SOUND.letter,
      bag: parts.bag,
      claim: (id, itemId, done) => {
        this.stopClaim = claimDelivery(parts.session, id, itemId, (confirmed) => {
          if (confirmed?.claimedAt !== undefined && confirmed.readAt !== null)
            this.receipt = { ...confirmed, readAt: confirmed.readAt }
          done(confirmed)
        })
      },
    })
    const sign = (doc: PlayerDoc) => (doc.gifts.waiting.length ? 'gift' : hasUnreadLetters(doc) ? 'letter' : 'empty')
    const show = (state: string, animate: boolean) => this.signs?.set(state !== 'empty', animate, state === 'gift')
    show(sign(store.doc), false)
    this.stopWatching = store.watch(sign, (state) => show(state, true))
    parts.session.on('answered', (_, outcome) => {
      if (outcome.readMail) this.sheet.remember(outcome.readMail)
    })
  }

  get hasGift(): boolean {
    return this.parts.store.doc.gifts.waiting.length > 0
  }
  get giftReady(): boolean {
    return this.gift.ready
  }

  openNext(): void {
    const first = this.parts.store.doc.gifts.waiting[0]
    if (first)
      this.openGift(giftMail(first), (mail) => {
        if (mail) this.openNext()
      })
  }

  private openGift(gift: GiftMail, then: (mail?: ReadMail) => void): void {
    const { image, toScreen, session } = this.parts
    if (!image) return
    this.gift.show(gift, toScreen(image.getCenter()), () => session.run({ type: 'openGift', id: gift.id }), then)
  }

  get hasUnread(): boolean {
    return hasUnreadLetters(this.parts.store.doc)
  }

  /** Whether the flag and the balloon say a letter waits (scripted checks). */
  get showsLetter(): boolean {
    return this.signs?.showsLetter ?? false
  }

  claimCentre() {
    return this.sheet.claimCentre()
  }

  /** The sheet on screen, including its close animation (scripted checks). */
  get sheetVisible(): boolean {
    return this.sheet.isVisible || this.gift.isOpen
  }

  get isOpen(): boolean {
    return this.sheet.isOpen || this.gift.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.sheet.owns(gameObject) || this.gift.owns(gameObject)
  }

  /** "Ler": the newest unread letter; once it is folded away, the next unread one opens, if any. */
  readNext(): void {
    this.readUnread(new Set())
  }

  /** "Cartas": the kept letters, newest first; a tap on one opens it. */
  showList(): void {
    const inbox = (): MailEntry[] => {
      const doc = this.parts.store.doc
      return [...doc.mailbox, ...doc.gifts.waiting.map(giftMail)].reverse().sort((a, b) => b.receivedAt - a.receivedAt)
    }
    this.sheet.showList(inbox, (entry, back) => {
      if (entry.kind === 'gift') {
        if (entry.readAt !== null) this.sheet.showReceipt(entry, () => back())
        else this.openGift(entry, back)
      } else this.open(entry, back)
    })
  }

  destroy(): void {
    this.stopClaim?.()
    this.stopWatching()
    this.signs?.destroy()
  }

  /**
   * Opens the newest unread letter not yet shown in this round. A letter shown once is never shown again in the same
   * round, even when its read is refused or still on its way, so a tap that folds it away always ends there.
   */
  private readUnread(shown: Set<string>): void {
    const next = unreadLetters(this.parts.store.doc)
      .filter((letter) => !shown.has(letter.id))
      .at(-1)
    if (!next) return
    shown.add(next.id)
    this.open(next, () => this.readUnread(shown))
  }

  private open(letter: Letter, then?: (entry?: ReadMail) => void): void {
    this.sheet.showLetter(letter, () => {
      const mail =
        this.receipt ??
        (letter.readAt === null ? this.parts.session.run({ type: 'readLetter', id: letter.id }).readMail : undefined)
      this.receipt = undefined
      then?.(mail)
    })
  }
}
