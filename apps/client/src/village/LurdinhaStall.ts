import type { Room } from '@colyseus/sdk'
import {
  CROPS,
  COOP_ITEM_ID,
  RACAO_PRICE,
  FARM_REFUSAL,
  VILLAGE_MSG,
  cropOfSeed,
  shopPriceFor,
  type StallBuyRequest,
  type StallResultReply,
  type StallSellRequest,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { SOUND } from '../constants/audio'
import { BAG_TAB_ICON } from '../constants/ui'
import { STALL_TEXT } from '../constants/village'
import { buyDeal, saleDeal } from '../ui/bag/perkPrice'
import { levelLock } from '../ui/bag/shopModel'
import { seedHint, SHOP_TEXT } from '../constants/shop'
import { outgoingEntries, gearLock, lockedAction } from '../farm/bagViews'
import { buyAction } from '../farm/shopActions'
import { shopFeedback } from '../farm/shopFeedback'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { PlayerStore } from '../state/PlayerStore'
import type { BagPanel, BagPoint, BagView } from '../ui/BagPanel'
import type { FarmHud } from '../ui/FarmHud'
import type { Toast } from '../ui/kit/Toast'

const priceOf = (id: string) => (id === COOP_ITEM_ID.racao ? RACAO_PRICE : (cropOfSeed(id)?.seedPrice ?? 0))

export interface LurdinhaStallParts {
  scene: Phaser.Scene
  room: Room
  store: PlayerStore
  bag: BagPanel
  hud: FarmHud
  toast: Toast
  audio: GameAudio
}

/** Both actions at the stall open the same two tabs. The server checks time and presence at the post. */
export class LurdinhaStall {
  private readonly views: readonly [BagView, BagView]
  private pending?: BagPoint

  constructor(private readonly parts: LurdinhaStallParts) {
    const { store, room } = parts
    this.views = [
      {
        shop: true,
        heading: SHOP_TEXT.stall,
        tabIcon: BAG_TAB_ICON.seeds,
        title: () => STALL_TEXT.seedsTab,
        emptyTitle: STALL_TEXT.emptySeeds,
        entries: () => [
          { itemId: COOP_ITEM_ID.racao, quality: 0, qty: 0, label: '' },
          ...CROPS.map((crop) => ({
            itemId: crop.seedId,
            quality: 0,
            qty: 0,
            label: '',
            ...levelLock(crop.unlockLevel > store.doc.progress.level, seedHint(crop.id)),
          })),
        ],
        nameOf: (entry) => cropOfSeed(entry.itemId)?.name,
        cropOfSeed,
        dealOf: (entry, qty) => buyDeal(store.doc, priceOf(entry.itemId), store.now(), qty),
        actionOf: (entry) => {
          const crop = cropOfSeed(entry.itemId)
          return buyAction(
            store.doc,
            entry.itemId,
            (qty) => shopPriceFor(store.doc, priceOf(entry.itemId), store.now(), qty),
            crop?.unlockLevel ?? 0,
            (qty, centre) => {
              if (this.pending) return
              if (sendIfOpen(room, VILLAGE_MSG.stallBuy, { seedId: entry.itemId, qty } satisfies StallBuyRequest))
                this.sent(centre)
            },
          )
        },
      },
      {
        shop: true,
        heading: SHOP_TEXT.sale,
        tabIcon: BAG_TAB_ICON.toShip,
        title: () => STALL_TEXT.sellTab,
        emptyTitle: STALL_TEXT.emptySell,
        entries: () => outgoingEntries(store.doc, true),
        descriptionOf: ({ itemId }) => gearLock(store.doc, itemId)?.toUpperCase(),
        dealOf: (entry) => saleDeal(store.doc, entry, store.now()),
        actionOf: ({ itemId, quality, qty: max }) =>
          lockedAction(store.doc, itemId) ?? {
            label: SHOP_TEXT.sell,
            max,
            startMax: true,
            run: (qty, centre) => {
              if (this.pending) return
              if (
                sendIfOpen(room, VILLAGE_MSG.stallSell, {
                  items: [{ itemId, quality, qty }],
                } satisfies StallSellRequest)
              )
                this.sent(centre)
            },
          },
      },
    ]
    onRoomMessage<StallResultReply>(room, VILLAGE_MSG.stallResult, (reply) => this.onResult(reply))
  }

  private sent(centre: BagPoint): void {
    this.pending = centre
    this.parts.bag.awaitTrade()
  }

  openSeeds(): void {
    this.parts.bag.open(this.views)
  }
  openSell(): void {
    this.parts.bag.open(this.views, 1)
  }

  private onResult(reply: StallResultReply) {
    const { store, bag, toast, audio } = this.parts
    const cell = this.pending
    this.pending = undefined
    const buy = reply.action === 'buy'
    const cost = shopPriceFor(store.doc, priceOf(reply.itemId ?? ''), store.now(), reply.qty)
    Object.assign(store.doc, reply.doc)
    if (!reply.refusal && reply.itemId) {
      const shown = bag.isShowing(this.views[buy ? 0 : 1]) ? cell : undefined
      shopFeedback(this.parts, shown, reply.itemId, buy ? cost : (reply.reis ?? 0), buy)
    }
    store.changed()
    bag.refresh()
    if (!reply.refusal) return
    bag.tradeRefused()
    audio.play(SOUND.denied)
    if (reply.refusal === FARM_REFUSAL.stallClosed) {
      bag.close()
      toast.show(STALL_TEXT.closed)
    } else if (reply.refusal === FARM_REFUSAL.notEnoughMoney) {
      bag.blinkFooterPrice()
      toast.show(STALL_TEXT.missingReis(Math.max(1, cost - store.doc.wallet.reis)))
    } else if (reply.refusal === FARM_REFUSAL.bagFull) bag.refuseFull()
  }
}
