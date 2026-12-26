import {
  STALL_MSG,
  STALL_REFUSAL,
  type GateStallReply,
  type StallAction,
  type StallBuyMessage,
  type StallCollectMessage,
  type StallGoods,
  type StallPutMessage,
  type StallSlot,
  type StallWithdrawMessage,
} from '@ff2/shared'
import type { Room } from '@colyseus/sdk'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { GATE_STALL, GATE_STALL_REFUSAL } from '../constants/gateStall'
import { MONEY_FLIGHT } from '../constants/ui'
import { shopFeedback } from '../farm/shopFeedback'
import { collectedNote } from '../farm/slips'
import { PinnedNote } from '../farm/PinnedNote'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel, BagPoint, BagView } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { payCoins } from '../ui/kit/payCoins'
import type { Toast } from '../ui/kit/Toast'
import { buyerStallView, type StallVisit } from './buyerStallView'
import { OWN_STALL_TAB, ownStallViews } from './ownStallViews'
import { plusPicture } from './plusPicture'

export interface StallDeskParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  bag: BagPanel
  hud: FarmHud
  toast: Toast
  audio: GameAudio
}

/** What was asked of the server, for the show of its answer. */
interface Asked {
  action: StallAction
  itemId?: string
  slot?: number
  /** Where on the sheet it leaves from; none when it was asked by the coin balloon. */
  cell?: BagPoint
  reis?: number
  view?: BagView
}

/**
 * What a player does at a stall on the trail (#765, #766): the owner's sheet, a buyer's sheet and the sales slip behind
 * the coin balloon. The client only asks; every show waits for the server's answer.
 */
export class StallDesk {
  private readonly own: readonly BagView[]
  private readonly flying: FlyingIcons
  private readonly note: PinnedNote
  private visiting?: { farm: string; view: BagView }
  /** The slot the player bought from last: when it empties, it was them. */
  private boughtFrom?: number
  private asked?: Asked

  constructor(private readonly parts: StallDeskParts) {
    const { scene, store, room, bag } = parts
    this.flying = new FlyingIcons(scene)
    this.note = new PinnedNote(scene)
    this.own = ownStallViews(store.doc, plusPicture(scene), {
      put: (offer, cell) =>
        this.ask({ action: 'put', itemId: offer.itemId, cell }, STALL_MSG.put, offer satisfies StallPutMessage),
      withdraw: (slot, qty, cell) =>
        this.ask({ action: 'withdraw', itemId: store.doc.stall.slots[slot]?.itemId, cell }, STALL_MSG.withdraw, {
          slot,
          qty,
        } satisfies StallWithdrawMessage),
      collect: (slot, cell) =>
        this.ask({ action: 'collect', cell: bag.footerCoinCentre() ?? cell }, STALL_MSG.collect, {
          slot,
        } satisfies StallCollectMessage),
      choose: () => bag.showTab(OWN_STALL_TAB.bag),
    })
    onRoomMessage<GateStallReply>(room, STALL_MSG.result, (reply) => this.answered(reply))
    room.onReconnect(() => this.forgetAsked())
  }

  openOwn(): void {
    this.parts.bag.open(this.own)
  }

  visit(visit: Omit<StallVisit, 'buy'>): void {
    const { store, bag } = this.parts
    const view = buyerStallView(store.doc, () => store.now(), {
      ...visit,
      buy: (goods, qty, cell) =>
        this.ask(
          { action: 'buy', itemId: goods.itemId, slot: goods.slot, cell, reis: goods.price * qty, view },
          STALL_MSG.buy,
          {
            ...goods,
            qty,
            farm: visit.farm,
          } satisfies StallBuyMessage,
        ),
    })
    this.visiting = { farm: visit.farm, view }
    this.boughtFrom = undefined
    bag.open([view])
  }

  /** The coin balloon was tapped: the slip opens on the answer, and its réis fly when it closes, like Danilo's. */
  collectWithSlip(): void {
    this.ask({ action: 'collect' }, STALL_MSG.collect, {} satisfies StallCollectMessage)
  }

  /** What is for sale at a stall changed: whoever was about to buy what somebody else just took is told so. */
  goodsChanged(farm: string, goods: readonly StallGoods[]): void {
    const { bag, hud, toast, audio } = this.parts
    if (this.visiting?.farm === farm && !this.asked && bag.isShowing(this.visiting.view)) {
      const slot = bag.selectedEntry()?.slot
      if (slot !== undefined && slot !== this.boughtFrom && !goods.some((left) => left.slot === slot)) {
        audio.play(SOUND.denied)
        hud.notify(toast, GATE_STALL_REFUSAL[STALL_REFUSAL.gone]!, GATE_STALL.icon)
      }
    }
    this.refresh()
  }

  /** What is for sale changed, or a head was painted: an open sheet shows it. */
  refresh(): void {
    const { bag } = this.parts
    const views = this.visiting ? [...this.own, this.visiting.view] : this.own
    if (views.some((view) => bag.isShowing(view))) bag.refresh()
  }

  get noteOpen(): boolean {
    return this.note.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.note.owns(gameObject)
  }

  private ask(asked: Asked, message: string, body: unknown): void {
    if (this.asked || !sendIfOpen(this.parts.room, message, body)) return
    this.asked = asked
    if (asked.cell) this.parts.bag.awaitTrade()
  }

  /** An answer may have been lost with the connection; the room sends the doc again, so the player may ask anew. */
  private forgetAsked(): void {
    if (this.asked?.cell) this.parts.bag.tradeRefused()
    this.asked = undefined
  }

  private answered(reply: GateStallReply): void {
    const { store } = this.parts
    const asked = this.asked
    this.asked = undefined
    const sold = store.doc.stall.slots.filter((slot): slot is StallSlot => slot !== null && slot.sold > 0)
    Object.assign(store.doc, reply.doc)
    if (reply.refusal) this.refused(reply.refusal)
    else if (asked) this.show(asked, reply.collected ?? 0, sold)
    store.changed()
    this.refresh()
  }

  private show(asked: Asked, collected: number, sold: readonly StallSlot[]): void {
    const { bag, audio } = this.parts
    const { action, itemId, cell, reis = 0 } = asked
    if (action === 'buy') {
      this.boughtFrom = asked.slot
      const at = asked.view && bag.isShowing(asked.view) ? cell : undefined
      return shopFeedback(this.parts, at, itemId!, reis, true)
    }
    if (action === 'collect' && !cell) return this.openSlip(sold, collected)
    const inSheet = this.own.some((view) => bag.isShowing(view))
    bag.tradeDone()
    if (action === 'put') {
      audio.play(SOUND.itemIn)
      const to = bag.tabIconCentre(OWN_STALL_TAB.stall)
      if (inSheet && cell && to) {
        this.flying.fly(
          itemId!,
          cell,
          () => to,
          1,
          () => {
            audio.play(SOUND.pieceLand)
            bag.hopTab(OWN_STALL_TAB.stall)
          },
        )
      }
      return
    }
    if (action === 'withdraw' && cell) {
      audio.play(SOUND.itemIn)
      this.flying.fly(
        itemId!,
        cell,
        () => bag.buttonMouth(),
        1,
        () => bag.pulseButton(),
      )
    }
    if (collected > 0 && cell) payCoins({ ...this.parts, flying: this.flying }, collected, cell, MONEY_FLIGHT)
  }

  private openSlip(sold: readonly StallSlot[], collected: number): void {
    const { store, hud, audio } = this.parts
    hud.holdBalance()
    audio.play(SOUND.letter)
    this.note.show(collectedNote(sold, collected, store.now()), (coinAt) => {
      payCoins({ ...this.parts, flying: this.flying }, collected, coinAt)
      hud.releaseBalance()
    })
  }

  private refused(refusal: string): void {
    const { bag, toast, audio, hud } = this.parts
    bag.tradeRefused()
    audio.play(SOUND.denied)
    if (refusal === STALL_REFUSAL.bagFull) return bag.refuseFull()
    if (refusal === STALL_REFUSAL.notEnoughMoney) return bag.blinkShortfall()
    const words = GATE_STALL_REFUSAL[refusal]
    if (words) hud.notify(toast, words, GATE_STALL.icon)
  }
}
