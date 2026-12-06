import { addItem, removeItem } from '../inventory/inventory'
import { itemInfo } from '../items/catalogue'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { priceAtQuality } from '../quality/quality'
import { brazilDay } from '../time/brazilTime'
import { checkSell, FARM_REFUSAL, type FarmRefusal } from './plots'

/**
 * The shipping box (Lucas, 2026-12-06): the player drops harvests in the box on the farm; at every midnight
 * (Brasília) someone comes by, takes everything and pays the fixed shop price for its quality. Collection is
 * derived from the clock, like growth: `collectShipping` settles it whenever the game looks.
 */

/** Pays for what was in the box at the last midnight. Returns the réis paid now (0 when nothing was due). */
export function collectShipping(doc: PlayerDoc, now: EpochMs): number {
  const box = doc.shipping
  const today = brazilDay(now)
  if (box.items.length === 0 || today <= box.day) return 0
  let reis = 0
  for (const stack of box.items)
    reis += priceAtQuality(itemInfo(stack.itemId)?.sellPrice ?? 0, stack.quality) * stack.qty
  box.items.length = 0
  doc.wallet.reis += reis
  box.lastPayout = { day: today, reis }
  return reis
}

/** What the box will pay at midnight. */
export function shippingValue(doc: PlayerDoc): number {
  let reis = 0
  for (const stack of doc.shipping.items) {
    reis += priceAtQuality(itemInfo(stack.itemId)?.sellPrice ?? 0, stack.quality) * stack.qty
  }
  return reis
}

/** Moves units from the bag into the box (sellable items only). */
export function shipItem(
  doc: PlayerDoc,
  itemId: string,
  qty: number,
  quality: number,
  now: EpochMs,
): FarmRefusal | null {
  const refusal = checkSell(doc, itemId, qty, quality)
  if (refusal) return refusal
  collectShipping(doc, now)
  removeItem(doc.inventory, itemId, qty, quality)
  addItem(doc.shipping.items, itemId, qty, quality)
  doc.shipping.day = brazilDay(now)
  return null
}

/** Takes units back from the box to the bag (before the midnight collection). */
export function unshipItem(
  doc: PlayerDoc,
  itemId: string,
  qty: number,
  quality: number,
  now: EpochMs,
): FarmRefusal | null {
  collectShipping(doc, now)
  if (qty < 1 || !removeItem(doc.shipping.items, itemId, qty, quality)) return FARM_REFUSAL.notEnoughItems
  addItem(doc.inventory, itemId, qty, quality)
  return null
}
