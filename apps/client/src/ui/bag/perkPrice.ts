import {
  goodShare,
  REPUTATION_PERKS,
  shopPriceFor,
  STALL_PRICE_RATIO,
  stallRatioOf,
  stallUnitPrice,
  type EpochMs,
  type ItemStack,
  type PlayerDoc,
} from '@ff2/shared'
import type { Deal } from './footerDeal'

/** How reputation changed a price (#646): what everyone else pays or gets, and by how much, in percent. */
export interface PerkPrice {
  /** One unit at everyone's price, crossed out over a better sale. A discount needs none: its total is beside the tag. */
  base?: number
  /** Below zero = a discount (Gente Boa), above = a better sale (Malandro). */
  percent: number
}

type PriceDeal = Extract<Deal, { kind: 'price' }>

/**
 * `qty` of a shop good at its list price, with this player's discount taken off the total. No perk is shown when
 * rounding leaves the total as it was, but its `total` still says the player has a discount.
 */
export function buyDeal(doc: PlayerDoc, price: number, now: EpochMs, qty = 1): PriceDeal {
  const base = price * qty
  const total = shopPriceFor(doc, price, now, qty)
  const share = goodShare(doc, now)
  if (share === 0) return { kind: 'price', qty, unit: price }
  if (total === base) return { kind: 'price', qty, unit: price, total }
  const percent = -REPUTATION_PERKS.shopDiscount * share * 100
  return { kind: 'price', qty, unit: price, total, perk: { percent } }
}

/** A stack sold on the spot to Tia Lurdinha at this player's price. */
export function saleDeal(
  doc: PlayerDoc,
  stack: Pick<ItemStack, 'itemId' | 'quality' | 'qty'>,
  now: EpochMs,
): PriceDeal {
  const ratio = stallRatioOf(doc, now)
  const base = stallUnitPrice(stack)
  const unit = stallUnitPrice(stack, ratio)
  const perk = unit === base ? undefined : { base, percent: (ratio / STALL_PRICE_RATIO - 1) * 100 }
  return { kind: 'price', qty: stack.qty, unit, perk }
}

/** "-3%", "+10%", "-0,4%". */
export function percentText(percent: number): string {
  const value = Math.round(percent * 10) / 10
  return `${value > 0 ? '+' : ''}${String(value).replace('.', ',')}%`
}
