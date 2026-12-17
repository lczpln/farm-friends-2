import type { Room } from '@colyseus/sdk'
import { FARM_REFUSAL, VILLAGE_MSG, type DonateRequest, type DonatedReply, type DonationAmount } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { DONATION_FEEL, DONATION_LOOK, DONATION_TEXT } from '../constants/donation'
import { COIN_ICON } from '../constants/ui'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { FarmHud } from '../ui/FarmHud'
import { formatReis } from '../ui/formatReis'
import { shakeFeel } from '../ui/kit/feel'
import type { FlyingIcons, ScreenPoint } from '../ui/kit/FlyingIcons'
import type { Toast } from '../ui/kit/Toast'
import { DonationPaper, type DonationFigures } from './DonationPaper'

export interface DonationBoxParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  hud: FarmHud
  toast: Toast
  audio: GameAudio
  flying: FlyingIcons
  /** The box's picture in the world (it rattles), if the map has one. */
  image: Phaser.GameObjects.Image | undefined
  /** The village's total in the room's state (every copy shows the same). */
  villageDonated: () => number
}

/**
 * The chapel's donation box (#174), any hour: the paper over the box, and a donation's show on the server's answer.
 * The coins arc from the réis pill into the box's slot, the box rattles, the goal bar and the player's total roll up.
 * A short purse is answered at once, without asking the server.
 */
export class DonationBox {
  private readonly paper: DonationPaper
  /** The village total the paper last showed, to notice gifts from others while it is open. */
  private seenDonated = 0
  private sending = false

  constructor(private readonly parts: DonationBoxParts) {
    this.paper = new DonationPaper(parts.scene, (amount) => this.choose(amount))
    onRoomMessage<DonatedReply>(parts.room, VILLAGE_MSG.donated, (reply) => this.onDonated(reply))
  }

  get isOpen(): boolean {
    return this.paper.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.paper.owns(gameObject)
  }

  /** Opens the paper over the box (the farmer stands by it). */
  open(): void {
    const { audio, hud } = this.parts
    this.seenDonated = this.parts.villageDonated()
    const slot = this.slotOnScreen()
    this.paper.show({ x: slot.x, y: slot.y - DONATION_LOOK.aboveBox }, hud.bottom, this.figures())
    audio.play(SOUND.open)
  }

  close(): void {
    if (!this.paper.isOpen) return
    this.paper.hide()
    this.parts.audio.play(SOUND.close)
  }

  /** Each frame: a gift made by someone else in the village shows on an open paper. */
  update(): void {
    if (!this.paper.isOpen) return
    const donated = this.parts.villageDonated()
    if (donated === this.seenDonated) return
    this.seenDonated = donated
    this.paper.refresh(this.figures())
  }

  /** The paper's button for an amount, on the screen (scripted checks). */
  buttonCentre(amount: DonationAmount): ScreenPoint | undefined {
    return this.paper.buttonCentre(amount)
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
    const { store, hud, audio, toast, flying } = this.parts
    this.sending = false
    const givenBefore = store.doc.donated
    Object.assign(store.doc, reply.doc)
    store.changed()
    if (reply.refusal) {
      audio.play(SOUND.denied)
      if (reply.refusal === FARM_REFUSAL.notEnoughMoney) toast.show(DONATION_TEXT.missingReis(formatReis(reply.amount)))
      this.paper.refresh(this.figures())
      return
    }
    this.seenDonated = reply.villageDonated
    const coins = DONATION_FEEL.coins[reply.amount]
    let landed = 0
    flying.fly(
      COIN_ICON,
      hud.coinCentre(),
      () => this.slotOnScreen(),
      coins,
      () => {
        landed++
        audio.playInRow(SOUND.coin)
        if (landed < coins) return
        this.rattle()
        audio.play(SOUND.confirm)
        this.paper.rollTo(
          { villageDonated: reply.villageDonated, given: store.doc.donated, purse: store.doc.wallet.reis },
          givenBefore,
        )
      },
    )
  }

  /** The box shakes sideways on its post as the coins drop in. */
  private rattle(): void {
    const { image, scene } = this.parts
    if (image) shakeFeel(scene, [image], DONATION_FEEL.rattle)
  }

  /** The box's top on the screen: where the coins drop in; the paper stands over it. */
  private slotOnScreen(): ScreenPoint {
    const { image, scene } = this.parts
    const camera = scene.cameras.main
    if (!image) return { x: scene.scale.width / 2, y: scene.scale.height / 2 }
    const top = image.getTopCenter()
    return {
      x: (top.x! - camera.scrollX) * camera.zoom,
      y: (top.y! - camera.scrollY) * camera.zoom,
    }
  }
}
