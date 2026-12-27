import {
  COOP_ITEM_ID,
  RACAO_PRICE,
  FARM_REFUSAL,
  VILLAGE_MSG,
  cropOfSeed,
  shopPriceFor,
  type BuyFeedRequest,
  type StallBuyRequest,
  type StallResultReply,
  type StallSellRequest,
} from '@ff2/shared'
import { SOUND } from '../constants/audio'
import { STALL_TEXT } from '../constants/village'
import { buyAction } from '../farm/shopActions'
import { shopFeedback } from '../farm/shopFeedback'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { BagPoint, BagView } from '../ui/BagPanel'
import type { LurdinhaStallParts } from './LurdinhaStall'

const priceOf = (id: string) => (id === COOP_ITEM_ID.racao ? RACAO_PRICE : (cropOfSeed(id)?.seedPrice ?? 0))

/** Both stalls share one reply channel. Play the exchange only in the view that sent the request. */
export class StallTrade {
  private pending?: { view: BagView; cell: BagPoint }

  constructor(readonly parts: LurdinhaStallParts) {
    onRoomMessage<StallResultReply>(parts.room, VILLAGE_MSG.stallResult, (reply) => this.onResult(reply))
  }

  buy(view: BagView, itemId: string) {
    const { store, room } = this.parts
    return buyAction(
      store.doc,
      itemId,
      (qty) => shopPriceFor(store.doc, priceOf(itemId), store.now(), qty),
      cropOfSeed(itemId)?.unlockLevel ?? 0,
      (qty, cell) => {
        if (this.pending) return
        const sent =
          itemId === COOP_ITEM_ID.racao
            ? sendIfOpen(room, VILLAGE_MSG.buyFeed, { qty } satisfies BuyFeedRequest)
            : sendIfOpen(room, VILLAGE_MSG.stallBuy, { seedId: itemId, qty } satisfies StallBuyRequest)
        if (sent) this.sent(view, cell)
      },
    )
  }

  sell(view: BagView, cell: BagPoint, order: StallSellRequest) {
    if (!this.pending && sendIfOpen(this.parts.room, VILLAGE_MSG.stallSell, order)) this.sent(view, cell)
  }

  private sent(view: BagView, cell: BagPoint) {
    this.pending = { view, cell }
    this.parts.bag.awaitTrade()
  }

  private onResult(reply: StallResultReply) {
    const { store, bag, toast, audio } = this.parts
    const pending = this.pending
    this.pending = undefined
    const buy = reply.action === 'buy'
    const cost = shopPriceFor(store.doc, priceOf(reply.itemId ?? ''), store.now(), reply.qty)
    Object.assign(store.doc, reply.doc)
    if (!reply.refusal && reply.itemId) {
      const shown = pending && bag.isShowing(pending.view) ? pending.cell : undefined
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
