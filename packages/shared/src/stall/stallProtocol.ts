import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import type { PlaceRefusal } from '../commands/placeRules'
import type { StallOffer, StallOrder, StallRefusal } from './stall'

/** What a walker asks at a stall on the trail (#763). Every one is answered with one `result`. */
export const STALL_MSG = {
  /** `StallOffer`: the owner puts items of the Bolsa on their stall. */
  put: 'gate-stall-put',
  /** `StallWithdrawMessage`: the owner takes unsold units back. */
  withdraw: 'gate-stall-withdraw',
  /** `StallCollectMessage`: the owner collects one slot, or all of them. */
  collect: 'gate-stall-collect',
  /** `StallBuyMessage`: anyone else buys. */
  buy: 'gate-stall-buy',
  result: 'gate-stall-result',
} as const

export type StallAction = 'put' | 'withdraw' | 'collect' | 'buy'

export type StallPutMessage = StallOffer

export interface StallWithdrawMessage {
  slot: number
  qty: number
}

export interface StallCollectMessage {
  /** Left out: every slot. */
  slot?: number
}

/** The farm whose stall it is, and what the buyer saw on the slot. */
export interface StallBuyMessage extends StallOrder {
  farm: string
}

/** The answer to the one who asked, with their own doc as it is now. */
export interface GateStallReply {
  action: StallAction
  doc: PlayerDoc
  serverTime: EpochMs
  /** Réis that went from the stall to the owner's purse. */
  collected?: number
  refusal?: StallRefusal | PlaceRefusal
}

/** One slot as anybody on the trail sees it. */
export type StallGoods = StallOrder

/** What is for sale: the public side of a stall, never the réis that wait on it. */
export function stallGoodsOf(doc: PlayerDoc): StallGoods[] {
  return doc.stall.slots.flatMap((stack, slot) => {
    if (!stack || stack.qty === 0) return []
    const { itemId, quality, qty, price } = stack
    return [{ slot, itemId, quality, qty, price }]
  })
}
