import { buySeed, checkSell, FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { countOf, removeItem } from '../inventory/inventory'
import { itemInfo } from '../items/catalogue'
import type { EpochMs, ItemStack, PlayerDoc } from '../player/PlayerDoc'
import { priceAtQuality } from '../quality/quality'
import { brazilMinuteOfDay, isVillageOpen } from './npcRoutine'

/** Tia Lurdinha buys on the spot for 50% of Danilo's shipping price (decided 2026-12-11). */
export const STALL_PRICE_RATIO = 0.5

/** Whether Tia Lurdinha's stall is open by the Brasília clock (05:00 to 19:00). */
export function isStallOpenAt(now: EpochMs): boolean {
  return isVillageOpen(brazilMinuteOfDay(now))
}

/**
 * What Tia Lurdinha pays for a list of stacks: 50% of Danilo's price, summed over the whole sale and rounded half up
 * once on the total (never per unit).
 */
export function stallQuote(items: readonly ItemStack[]): number {
  let daniloTotal = 0
  for (const stack of items) {
    if (stack.qty <= 0) continue
    daniloTotal += priceAtQuality(itemInfo(stack.itemId)?.sellPrice ?? 0, stack.quality) * stack.qty
  }
  return Math.floor(daniloTotal * STALL_PRICE_RATIO + 0.5)
}

export interface StallSaleOutcome {
  reis: number
  refusal: FarmRefusal | null
}

/**
 * Sells `items` on the spot at Tia Lurdinha's stall. Refuses `stall-closed` outside 05:00-19:00 Brasília or when
 * she is not at her post. Pays 50% of Danilo's total rounded half up once on the whole sale.
 */
export function sellAtStall(
  doc: PlayerDoc,
  items: readonly ItemStack[],
  now: EpochMs,
  atPost = true,
): StallSaleOutcome {
  if (!atPost || !isStallOpenAt(now)) return { reis: 0, refusal: FARM_REFUSAL.stallClosed }
  if (items.length === 0) return { reis: 0, refusal: FARM_REFUSAL.notEnoughItems }

  const totals = new Map<string, { itemId: string; quality: number; qty: number }>()
  for (const stack of items) {
    const refusal = checkSell(doc, stack.itemId, stack.qty, stack.quality)
    if (refusal) return { reis: 0, refusal }
    const key = `${stack.itemId}:${stack.quality}`
    const prev = totals.get(key)
    const nextQty = (prev?.qty ?? 0) + stack.qty
    if (countOf(doc.inventory, stack.itemId, stack.quality) < nextQty) {
      return { reis: 0, refusal: FARM_REFUSAL.notEnoughItems }
    }
    totals.set(key, { itemId: stack.itemId, quality: stack.quality, qty: nextQty })
  }

  const reis = stallQuote(items)
  for (const stack of totals.values()) removeItem(doc.inventory, stack.itemId, stack.qty, stack.quality)
  doc.wallet.reis += reis
  return { reis, refusal: null }
}

/** Buys `qty` of `seedId` at Tia Lurdinha's stall at village price; refused `stall-closed` at night or away from post. */
export function buySeedAtStall(
  doc: PlayerDoc,
  seedId: string,
  qty: number,
  now: EpochMs,
  atPost = true,
): FarmRefusal | null {
  if (!atPost || !isStallOpenAt(now)) return FARM_REFUSAL.stallClosed
  return buySeed(doc, seedId, qty)
}
