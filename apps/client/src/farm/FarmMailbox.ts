import { hasUnreadLetters, lettersNewestFirst, unreadLetters, type Letter } from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel } from '../ui/BagPanel'
import { LetterSheet } from '../ui/letter/LetterSheet'
import type { FarmSession } from './FarmSession'
import { MailboxSigns } from './MailboxSigns'

export interface FarmMailboxParts {
  scene: Phaser.Scene
  session: FarmSession
  store: PlayerStore
  /** The mailbox piece on the map, when the map has one. */
  image: Phaser.GameObjects.Image | undefined
  bag: BagPanel
  playerName: () => string | undefined
  play: (id: string) => void
}

/**
 * The owner's mailbox (#289): its signs follow the doc (flag, balloon, the Bolsa's envelope pip), "Ler" opens the
 * newest unread letter and then each next one, "Cartas" lists the kept letters. A letter counts as read when it is
 * folded away, so the balloon pops on the farm, not under the sheet.
 */
export class FarmMailbox {
  private readonly signs: MailboxSigns | undefined
  private readonly sheet: LetterSheet
  private readonly stopWatching: () => void

  constructor(private readonly parts: FarmMailboxParts) {
    const { scene, store, image, bag } = parts
    this.signs = image ? new MailboxSigns(scene, image) : undefined
    this.sheet = new LetterSheet(scene, { playerName: parts.playerName, play: parts.play, openSound: SOUND.letter })
    const show = (unread: boolean, animate: boolean) => {
      this.signs?.set(unread, animate)
      bag.letterWaiting(unread)
    }
    show(hasUnreadLetters(store.doc), false)
    this.stopWatching = store.watch(hasUnreadLetters, (unread) => show(unread, true))
  }

  get hasUnread(): boolean {
    return hasUnreadLetters(this.parts.store.doc)
  }

  /** Whether the flag and the balloon say a letter waits (scripted checks). */
  get showsLetter(): boolean {
    return this.signs?.showsLetter ?? false
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.sheet.owns(gameObject)
  }

  /** "Ler": the newest unread letter; once it is folded away, the next unread one opens, if any. */
  readNext(): void {
    this.readUnread(new Set())
  }

  /** "Cartas": the kept letters, newest first; a tap on one opens it. */
  showList(): void {
    this.sheet.showList(lettersNewestFirst(this.parts.store.doc), (letter) => this.open(letter))
  }

  destroy(): void {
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

  private open(letter: Letter, then?: () => void): void {
    this.sheet.showLetter(letter, () => {
      if (letter.readAt === null) this.parts.session.run({ type: 'readLetter', id: letter.id })
      then?.()
    })
  }
}
