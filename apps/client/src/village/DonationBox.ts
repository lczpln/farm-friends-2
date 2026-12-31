import type { Room } from '@colyseus/sdk'
import {
  DEED,
  FARM_REFUSAL,
  GOLDEN_BOOK,
  VILLAGE_MSG,
  goldenTierStart,
  type DonateRequest,
  type DonatedReply,
  type DonationAmount,
  type DoneBy,
  type GoldenBookReply,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import {
  DONATION_FEEL,
  DONATION_LOOK,
  DONATION_TEXT,
  GOLDEN_BOOK_FEEL,
  GOLDEN_BOOK_ICON,
  GOLDEN_BOOK_TEXT,
} from '../constants/donation'
import { OTHERS_AT_WORK } from '../constants/deeds'
import { ICONS_KEY } from '../constants/entry'
import { COIN_ICON, FEEL, UI_DEPTH } from '../constants/ui'
import { OTHERS_LOOT_FEEL } from '../constants/wilds'
import type { OthersDeeds } from '../farm/OthersDeeds'
import type { Blow } from '../farm/TreeChop'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { FarmHud } from '../ui/FarmHud'
import { formatReis } from '../ui/formatReis'
import { iconFrame } from '../ui/icons'
import { shakeFeel } from '../ui/kit/feel'
import { FlyingIcons, type ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import { OnFirstOpen } from '../ui/window/OnFirstOpen'
import { DonationPaper, type DonationFigures, type OverBox } from './DonationPaper'
import { GoldenBookPaper } from './GoldenBookPaper'

export interface DonationBoxParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  hud: FarmHud
  toast: Toast
  audio: GameAudio
  /** The box's picture in the world (it rattles), if the map has one. */
  image: Phaser.GameObjects.Image | undefined
  /** What the other players do. */
  deeds: OthersDeeds
  /** The village's total in the room's state (every copy shows the same). */
  villageDonated: () => number
}

/**
 * The chapel's donation box (#174), any hour: the paper over the box, and a donation's show on the server's answer.
 * The coins arc from the réis pill into the box's slot, the box rattles, the goal bar and the player's total roll up.
 * A short purse is answered at once, without asking the server.
 */
export class DonationBox {
  private readonly paper: OnFirstOpen<DonationPaper>
  /** The coins fly under the paper, so they never hide its figures, and come out of it above the slot. */
  private readonly flying: FlyingIcons
  /** The village total the paper last showed, to notice gifts from others while it is open. */
  private seenDonated = 0
  private sending = false
  /** The chapel's Golden Book (#175): opens where the donation paper stood. */
  private readonly book: OnFirstOpen<GoldenBookPaper>
  private readingBook = false

  constructor(private readonly parts: DonationBoxParts) {
    this.flying = new FlyingIcons(parts.scene, UI_DEPTH + DONATION_LOOK.depth - 1)
    const closed = () => this.onClosed()
    this.paper = new OnFirstOpen(
      () =>
        new DonationPaper(
          parts.scene,
          (amount) => this.choose(amount),
          () => parts.audio.play(SOUND.levelUp),
          () => this.askForBook(),
          closed,
        ),
    )
    this.book = new OnFirstOpen(() => new GoldenBookPaper(parts.scene, () => this.backFromBook(), closed))
    onRoomMessage<DonatedReply>(parts.room, VILLAGE_MSG.donated, (reply) => this.onDonated(reply))
    parts.deeds.shows(DEED.donate, (deed, blow) => this.othersGave(deed, blow))
    onRoomMessage<GoldenBookReply>(parts.room, VILLAGE_MSG.goldenBook, (reply) => this.onBook(reply))
  }

  get isOpen(): boolean {
    return this.paper.isOpen || this.book.isOpen
  }

  close(): void {
    for (const paper of [this.paper, this.book]) if (paper.isOpen) paper.get().close()
  }

  /** Opens the paper over the box (the farmer stands by it). */
  open(): void {
    this.seenDonated = this.parts.villageDonated()
    this.paper.get().show(this.overBox, this.figures())
    this.parts.audio.play(SOUND.open)
  }

  private onClosed(): void {
    this.readingBook = false
    this.parts.audio.play(SOUND.close)
  }

  /** The Golden Book's plank on the donation paper, on the screen (scripted checks). */
  bookButtonCentre(): ScreenPoint | undefined {
    return this.paper.made?.bookButtonCentre()
  }

  /** Each frame: a gift made by someone else in the village shows on an open paper. */
  update(): void {
    if (!this.paper.isOpen) return
    const donated = this.parts.villageDonated()
    if (donated === this.seenDonated) return
    this.seenDonated = donated
    this.paper.get().refresh(this.figures())
  }

  /** The paper's button for an amount, on the screen (scripted checks). */
  buttonCentre(amount: DonationAmount): ScreenPoint | undefined {
    return this.paper.made?.buttonCentre(amount)
  }

  /** Where the papers stand: their bottom middle just above the box's slot. */
  private readonly overBox: OverBox = () => {
    const slot = this.slotOnScreen()
    return { at: { x: slot.x, y: slot.y - DONATION_LOOK.aboveBox }, top: this.parts.hud.bottom }
  }

  private askForBook(): void {
    if (this.readingBook) return
    this.readingBook = true
    this.parts.audio.play(SOUND.tap)
    sendIfOpen(this.parts.room, VILLAGE_MSG.readGoldenBook, {})
  }

  /** The book's page arrived: it opens where the donation paper stood (unless the papers were closed meanwhile). */
  private onBook(reply: GoldenBookReply): void {
    if (!this.readingBook || !this.paper.isOpen) return
    this.readingBook = false
    const { doc } = this.parts.store
    this.paper.get().hide()
    this.book.get().show(this.overBox, {
      ...reply,
      missingForFirst: Math.max(0, goldenTierStart(GOLDEN_BOOK.firstTier) - doc.donated),
      formatReis,
    })
    this.parts.audio.play(SOUND.open)
  }

  private backFromBook(): void {
    this.book.get().hide()
    this.paper.get().show(this.overBox, this.figures())
    this.parts.audio.play(SOUND.tap)
  }

  /** A new Golden Book tier (#175): the book pops over the box with the chapter jingle and a toast. */
  private celebrateTier(): void {
    const { scene, audio, toast } = this.parts
    // From the paper's book plank (the name goes into the book), else from the box.
    const at = this.bookButtonCentre() ?? this.slotOnScreen()
    const { liftPx, scale, ms } = GOLDEN_BOOK_FEEL.pop
    const icon = scene.add
      .image(at.x, at.y, ICONS_KEY, iconFrame(scene, GOLDEN_BOOK_ICON))
      .setScrollFactor(0)
      // Over the paper: it rises from the slot into view.
      .setDepth(UI_DEPTH + DONATION_LOOK.depth + GOLDEN_BOOK_FEEL.overPaper)
      .setScale(0)
    scene.tweens.chain({
      targets: icon,
      tweens: [
        { y: at.y - liftPx, scale, duration: ms, ease: 'Back.easeOut' },
        { alpha: 0, duration: GOLDEN_BOOK_FEEL.fadeMs, delay: GOLDEN_BOOK_FEEL.holdMs },
      ],
      onComplete: () => icon.destroy(),
    })
    audio.play(SOUND.chapter)
    if (this.paper.isOpen) this.paper.get().flashNote(GOLDEN_BOOK_TEXT.written, FEEL.toastMs)
    else toast.show(GOLDEN_BOOK_TEXT.written, GOLDEN_BOOK_ICON)
  }

  private figures(): DonationFigures {
    const { doc } = this.parts.store
    return { villageDonated: this.parts.villageDonated(), given: doc.donated, purse: doc.wallet.reis }
  }

  private choose(amount: DonationAmount): void {
    const { store, audio, toast } = this.parts
    if (this.sending) return
    const purse = store.doc.wallet.reis
    if (purse < amount) {
      audio.play(SOUND.denied)
      toast.show(DONATION_TEXT.missingReis(formatReis(amount - purse)))
      return
    }
    audio.play(SOUND.tap)
    this.sending = true
    sendIfOpen(this.parts.room, VILLAGE_MSG.donate, { amount } satisfies DonateRequest)
  }

  private onDonated(reply: DonatedReply): void {
    const { store, hud, audio, toast } = this.parts
    this.sending = false
    const givenBefore = store.doc.donated
    Object.assign(store.doc, reply.doc)
    store.changed()
    if (reply.refusal) {
      audio.play(SOUND.denied)
      if (reply.refusal === FARM_REFUSAL.notEnoughMoney) toast.show(DONATION_TEXT.missingReis(formatReis(reply.amount)))
      this.paper.made?.refresh(this.figures())
      return
    }
    this.seenDonated = reply.villageDonated
    const coins = DONATION_FEEL.coins[reply.amount]
    // The figures roll while the coins fly in, ending as the last one drops.
    const { firstMs, spreadMs } = FlyingIcons.landings(coins, DONATION_FEEL.flight)
    this.paper.made?.rollTo(
      { villageDonated: reply.villageDonated, given: store.doc.donated, purse: store.doc.wallet.reis },
      givenBefore,
      { delayMs: firstMs, durationMs: Math.max(FEEL.countUpMs, spreadMs) },
    )
    hud.showChange(-reply.amount)
    let landed = 0
    this.flying.fly(
      COIN_ICON,
      hud.coinCentre(),
      () => this.slotOnScreen(),
      coins,
      () => {
        landed++
        audio.playInRow(SOUND.coin)
        if (landed < coins) return
        this.rattle()
        if (reply.goldenTier === undefined) audio.play(SOUND.confirm)
        else this.celebrateTier()
      },
      DONATION_FEEL.flight,
    )
  }

  /** Another player's coin goes into the slot, and the box rattles for them too. How much they gave is theirs to know. */
  private othersGave({ sessionId }: DoneBy, { loudness }: Blow): void {
    const { deeds, image, scene, audio } = this.parts
    if (!image) return
    const { slotInPicture } = DONATION_LOOK
    const corner = image.getTopLeft()
    const slot = { x: corner.x! + slotInPicture.x, y: corner.y! + slotInPicture.y }
    deeds.putsIn(sessionId, COIN_ICON, slot, OTHERS_AT_WORK.smallItemScale)
    scene.time.delayedCall(OTHERS_LOOT_FEEL.ms, () => {
      this.rattle()
      if (loudness > 0) audio.play(SOUND.coin, undefined, loudness)
    })
  }

  /** The box shakes sideways on its post as the coins drop in. */
  private rattle(): void {
    const { image, scene } = this.parts
    if (image) shakeFeel(scene, [image], DONATION_FEEL.rattle)
  }

  /** The box's coin slot on the screen: where the coins drop in; the paper stands over it. */
  private slotOnScreen(): ScreenPoint {
    const { image, scene } = this.parts
    if (!image) return { x: scene.scale.width / 2, y: scene.scale.height / 2 }
    const camera = scene.cameras.main
    const view = camera.worldView
    const corner = image.getTopLeft()
    const { slotInPicture } = DONATION_LOOK
    const worldX = corner.x! + slotInPicture.x * image.scaleX
    const worldY = corner.y! + slotInPicture.y * image.scaleY
    return { x: (worldX - view.x) * camera.zoom, y: (worldY - view.y) * camera.zoom }
  }
}
