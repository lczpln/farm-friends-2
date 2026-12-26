import { STALL, stallBuysLeft, stallBuysToday, type EpochMs, type PlayerDoc, type StallGoods } from '@ff2/shared'
import { GATE_STALL, GATE_STALL_TEXT } from '../constants/gateStall'
import { COIN_ICON } from '../constants/ui'
import { stackName } from '../farm/bagViews'
import { buyAction } from '../farm/shopActions'
import type { BagEntry, BagLine, BagPoint, BagView } from '../ui/BagPanel'
import { formatReis } from '../ui/formatReis'
import { shortName } from './gateTagName'

/** The stall a player looks at, and what they may do there. */
export interface StallVisit {
  farm: string
  owner: string
  /** What is for sale now. */
  goods(): readonly StallGoods[]
  /** The seller's head, once painted (friends only). */
  head(): string | undefined
  buy(goods: StallGoods, qty: number, cell: BagPoint): void
}

/** Somebody else's stall (#766, Lucas 2026-12-25, look 3-A): the price is said only by the receipt. */
export function buyerStallView(doc: PlayerDoc, now: () => EpochMs, visit: StallVisit): BagView {
  const goodsOf = (entry: BagEntry) => visit.goods().find(({ slot }) => slot === entry.slot)
  const priceOf = (entry: BagEntry) => goodsOf(entry)?.price ?? 0
  return {
    shop: true,
    heading: GATE_STALL_TEXT.buyHeading,
    tabIcon: GATE_STALL.icon,
    tabPicture: visit.head,
    title: () => GATE_STALL_TEXT.tabOf(shortName(visit.owner)),
    emptyTitle: GATE_STALL_TEXT.soldOut,
    slots: () => STALL.slots,
    entries: () =>
      visit.goods().map(({ itemId, quality, qty, slot }) => ({ itemId, quality, qty, slot, label: String(qty) })),
    nameOf: stackName,
    dealOf: (entry) => ({ kind: 'price', qty: 1, unit: priceOf(entry) }),
    detailsOf: (entry, qty) => {
      const price = priceOf(entry)
      const coin = { icon: COIN_ICON }
      return [
        [`${qty} × ${formatReis(price)}`, coin],
        [`Total ${formatReis(qty * price)}`, coin],
        todayLine(doc, visit.farm, now()),
      ]
    },
    actionOf: (entry) => {
      const left = stallBuysLeft(doc, visit.farm, now())
      if (left === 0) return { label: GATE_STALL_TEXT.dayLimit, disabled: true }
      const goods = goodsOf(entry)
      const run = (qty: number, cell: BagPoint) => goods && visit.buy(goods, qty, cell)
      return buyAction(doc, entry.itemId, (qty) => priceOf(entry) * qty, 0, run, Math.min(left, goods?.qty ?? 0))
    },
  }
}

/** How much of the day's limit is used: this stall's, or everybody's once that is the tighter one. */
function todayLine(doc: PlayerDoc, farm: string, now: EpochMs): BagLine {
  const { today, here } = stallBuysToday(doc, farm, now)
  const { perBuyerDay, perBuyerStallDay } = STALL
  const text =
    perBuyerDay - today < perBuyerStallDay - here
      ? GATE_STALL_TEXT.todayAll(today, perBuyerDay)
      : GATE_STALL_TEXT.todayHere(here, perBuyerStallDay)
  return [{ text, small: true }]
}
