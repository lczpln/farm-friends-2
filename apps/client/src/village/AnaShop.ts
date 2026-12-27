import Phaser from 'phaser'
import {
  FISHING_SHOP,
  openFishingOrder,
  parcelDay,
  VILLAGE_NPC,
  MAX_BAIT_QTY,
  VILLAGE_MSG,
  countOf,
  equippedRodId,
  ownsRod,
  shopPriceFor,
  type BuyFishingGearRequest,
  type EquipFishingGearRequest,
  type FishingGearReply,
  type PlayerDoc,
} from '@ff2/shared'
import { COIN_ICON, FEEL, MONEY_FLIGHT } from '../constants/ui'
import { ANA_SHOP } from '../constants/anaShop'
import { SOUND } from '../constants/audio'
import { buyDeal } from '../ui/bag/perkPrice'
import { levelLock } from '../ui/bag/shopModel'
import { fishingHint, SHOP_TEXT } from '../constants/shop'
import { buyAction } from '../farm/shopActions'
import { shopFeedback } from '../farm/shopFeedback'
import { equipMessage } from '../farm/bagViews'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { BagPoint, BagView } from '../ui/BagPanel'
import { prefersReducedMotion } from '../ui/kit/feel'
import { FlyingIcons } from '../ui/kit/FlyingIcons'
import { formatReis } from '../ui/formatReis'
import type { LurdinhaStallParts } from './LurdinhaStall'
import { npcLine } from './npcLine'

const offer = (id: string) => FISHING_SHOP.find((row) => row.itemId === id)!

/** The room checks Ana's position and opening hours. Equipping from the Bolsa is independent of her schedule. */
export class AnaShop {
  private readonly flying: FlyingIcons
  private readonly views: readonly [BagView, BagView]
  private readonly board: readonly [BagView, BagView]
  private pending?: BagPoint | 'equip'
  private framed = false
  constructor(
    private readonly parts: LurdinhaStallParts & { frame(order: boolean): void; unframe(): void; cheer(): void },
  ) {
    this.flying = new FlyingIcons(parts.scene)
    this.views = [this.view('rod'), this.view('bait')]
    this.board = [this.view('rod', true), this.view('bait', true)]
    const { scene } = parts
    const watch = () => {
      if (
        !this.framed ||
        this.views.some((view) => parts.bag.isShowing(view)) ||
        this.board.some((view) => parts.bag.isShowing(view))
      )
        return
      this.framed = false
      parts.unframe()
    }
    scene.events.on(Phaser.Scenes.Events.UPDATE, watch)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, watch))
    onRoomMessage<FishingGearReply>(parts.room, VILLAGE_MSG.fishingGearResult, (reply) => this.result(reply))
  }

  open(order = false) {
    if (order) {
      const { store } = this.parts
      const delayed =
        store.doc.mailbox.some((letter) => letter.from === VILLAGE_NPC.ana && letter.attachments) ||
        store.doc.fishing.orders.some((o) => o.day < parcelDay(store.now()))
      for (const tab of this.board) tab.heading = delayed ? ANA_SHOP.title : ANA_SHOP.delivery
    }
    this.parts.bag.open(order ? this.board : this.views)
    this.framed = true
    this.parts.frame(order)
  }

  firstCan(doc: PlayerDoc, head?: BagPoint) {
    const { store, bag, toast } = this.parts
    Object.assign(store.doc, doc)
    store.changed()
    const land = () => {
      bag.pulseButton()
      toast.show(ANA_SHOP.present, ANA_SHOP.can)
    }
    if (head) this.flying.fly(ANA_SHOP.can, head, () => bag.buttonMouth(), 1, land)
    else land()
  }

  equip(itemId: string) {
    if (
      !this.pending &&
      sendIfOpen(this.parts.room, VILLAGE_MSG.equipFishingGear, { itemId } satisfies EquipFishingGearRequest)
    )
      this.pending = 'equip'
  }

  private view(kind: 'rod' | 'bait', order = false): BagView {
    const { store, room } = this.parts
    const list = FISHING_SHOP.filter((row) => row.kind === kind)
    const rods = kind === 'rod'
    const title = rods ? ANA_SHOP.rods : ANA_SHOP.baits
    const pending = (id: string) => (order || rods ? openFishingOrder(store.doc, id) : undefined)
    return {
      shop: true,
      heading: order ? ANA_SHOP.delivery : ANA_SHOP.title,
      tabIcon: list[0]!.itemId,
      title: () => title,
      emptyTitle: title,
      entries: () =>
        list.map(({ itemId, nivel }) => {
          const owned = ownsRod(store.doc, itemId)
          const qty = rods ? Number(owned && !pending(itemId)) : countOf(store.doc.inventory, itemId)
          return {
            itemId,
            quality: 0,
            qty,
            label: qty ? String(qty) : '',
            ...levelLock(!owned && store.doc.progress.level < nivel, fishingHint(itemId)),
          }
        }),
      descriptionOf: ({ itemId }) => {
        const delivery = pending(itemId)
        if (delivery && delivery.day < parcelDay(store.now())) return ANA_SHOP.collect
        return ANA_SHOP.tip[itemId]?.toUpperCase()
      },
      dealOf: ({ itemId }, qty) => {
        const delivery = pending(itemId)
        if (delivery) return { kind: 'note', words: ANA_SHOP.orderedQty(delivery.qty) }
        return ownsRod(store.doc, itemId)
          ? { kind: 'note', words: ANA_SHOP.owned }
          : buyDeal(store.doc, offer(itemId).price, store.now(), qty)
      },
      actionOf: ({ itemId }) => {
        if (pending(itemId)) return { label: ANA_SHOP.ordered, disabled: true }
        if (ownsRod(store.doc, itemId))
          return { label: itemId === equippedRodId(store.doc) ? ANA_SHOP.hand : ANA_SHOP.owned, disabled: true }
        const { nivel } = offer(itemId)
        const action = buyAction(
          store.doc,
          itemId,
          (qty) => this.priceOf(itemId, qty),
          nivel,
          (qty, centre) => {
            if (
              !this.pending &&
              sendIfOpen(room, order ? VILLAGE_MSG.orderFishingGear : VILLAGE_MSG.buyFishingGear, {
                itemId,
                qty,
              } satisfies BuyFishingGearRequest)
            ) {
              this.pending = centre
              this.parts.bag.awaitTrade()
            }
          },
          rods ? 1 : MAX_BAIT_QTY,
          order ? 'order' : 'now',
          order ? undefined : () => this.noDiscount(),
        )
        if (order && action.run) action.label = ANA_SHOP.order
        if (rods) delete action.max
        return action
      },
    }
  }

  /** What `qty` of these cost this player. */
  private priceOf(itemId: string, qty: number): number {
    const { store } = this.parts
    return shopPriceFor(store.doc, offer(itemId).price, store.now(), qty)
  }

  private noDiscount(): void {
    const { bag, toast, store } = this.parts
    bag.blinkShortfall()
    toast.showAbove(bag.sheetTop, npcLine(ANA_SHOP.noDiscount, store.doc.look.body))
  }

  private result(reply: FishingGearReply) {
    const { bag, toast, audio, store } = this.parts
    const { refusal, itemId, qty, action } = reply
    const pending = this.pending
    this.pending = undefined
    Object.assign(store.doc, reply.doc)
    if (refusal) {
      bag.tradeRefused()
      audio.play(SOUND.denied)
      if (refusal === 'away') {
        bag.close()
        toast.show(action === 'order' ? ANA_SHOP.far : ANA_SHOP.away)
      } else if (refusal === 'full') bag.refuseFull()
      else if (refusal === 'funds') {
        if (action === 'buy') this.noDiscount()
        else toast.show(SHOP_TEXT.missing(formatReis(this.priceOf(itemId, qty) - store.doc.wallet.reis)))
      } else toast.show(ANA_SHOP.unavailable)
    } else if (action === 'order') {
      const { hud } = this.parts
      const coin = hud.coinCentre()
      hud.showChange(-this.priceOf(itemId, qty))
      hud.pulseCoin()
      audio.play(SOUND.buy)
      toast.showAbove(bag.isOpen ? bag.sheetTop : Infinity, ANA_SHOP.orderedToast, itemId)
      bag.tradeDone()
      if (pending && pending !== 'equip' && this.board.some((view) => bag.isShowing(view)) && !prefersReducedMotion()) {
        let left = Math.min(FEEL.maxCoinsFlying, qty)
        this.flying.fly(
          COIN_ICON,
          coin,
          () => pending,
          left,
          () => {
            audio.playInRow(SOUND.coin)
            if (--left === 0) bag.pulseCell(pending, itemId)
          },
          MONEY_FLIGHT,
        )
      }
    } else if (action === 'equip') {
      audio.play(SOUND.toolTaken)
      toast.showAbove(bag.isOpen ? bag.sheetTop : Infinity, equipMessage(store.doc, itemId), itemId)
    } else {
      const showing = bag.isShowing(this.views[offer(itemId).kind === 'rod' ? 0 : 1])
      const cell = showing && pending !== 'equip' ? pending : undefined
      shopFeedback(this.parts, cell, itemId, this.priceOf(itemId, qty), true)
      if (cell) this.parts.cheer()
      const line = ANA_SHOP.lines[itemId]
      if (cell && line) toast.showAbove(bag.sheetTop, npcLine(line, store.doc.look.body), itemId)
    }
    store.changed()
    bag.refresh()
  }
}
