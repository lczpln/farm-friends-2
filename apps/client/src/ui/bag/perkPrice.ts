import {
  goodShare,
  REPUTATION_PERKS,
  shopPriceFor,
  STALL_PRICE_RATIO,
  stallQuote,
  stallRatioOf,
  stallUnitPrice,
  takesStallBonus,
  type EpochMs,
  type ItemStack,
  type PlayerDoc,
} from '@ff2/shared'
import type { Deal } from './footerDeal'

/** By how much reputation changed the total of a trade (#646), in percent. */
export interface PerkPrice {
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

/**
 * `qty` of a stack sold on the spot to Tia Lurdinha at everyone's price, with this player's bonus put on the total. As
 * for a discount, no perk is shown when rounding leaves the total as it was.
 */
export function saleDeal(
  doc: PlayerDoc,
  { itemId, quality, qty: held }: Pick<ItemStack, 'itemId' | 'quality' | 'qty'>,
  now: EpochMs,
  qty = held,
): PriceDeal {
  const ratio = stallRatioOf(doc, now)
  const unit = stallUnitPrice({ itemId, quality })
  if (ratio === STALL_PRICE_RATIO || !takesStallBonus(itemId)) return { kind: 'price', qty, unit }
  const total = stallQuote([{ itemId, quality, qty }], ratio)
  const bonus = ratio / STALL_PRICE_RATIO - 1
  const perk = total === unit * qty ? undefined : { percent: bonus * 100 }
  return { kind: 'price', qty, unit, total, bonus, perk }
}

/** "-3%", "+10%", "-0,4%". */
export function percentText(percent: number): string {
  const value = Math.round(percent * 10) / 10
  return `${value > 0 ? '+' : ''}${String(value).replace('.', ',')}%`
}
