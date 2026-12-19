import { addItem, countOf, removeItem } from '../inventory/inventory'
import { fitsInBag } from '../inventory/bag'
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
  const reis = shippingValue(doc)
  const items = box.items.map((stack) => ({ ...stack }))
  box.items.length = 0
  doc.wallet.reis += reis
  box.lastPayout = { day: today, reis, items, seen: false }
  return reis
}

/** A midnight has passed since items went in the box: Danilo has something to collect. */
export function isShippingDue(doc: PlayerDoc, now: EpochMs): boolean {
  return doc.shipping.items.length > 0 && brazilDay(now) > doc.shipping.day
}

/** The player has been told of the last payout (Danilo in person, or his note read). */
export function markPayoutSeen(doc: PlayerDoc): void {
  if (doc.shipping.lastPayout) doc.shipping.lastPayout.seen = true
}

/** Réis paid that the player has not been told of yet: the HUD counts them in when Danilo or his note says so. */
export function unreadPayoutReis(doc: PlayerDoc): number {
  const payout = doc.shipping.lastPayout
  return payout && !payout.seen ? payout.reis : 0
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
  if (!Number.isSafeInteger(qty) || qty < 1 || countOf(doc.shipping.items, itemId, quality) < qty)
    return FARM_REFUSAL.notEnoughItems
  if (!fitsInBag(doc, [{ itemId, qty, quality }])) return FARM_REFUSAL.bagFull
  removeItem(doc.shipping.items, itemId, qty, quality)
  addItem(doc.inventory, itemId, qty, quality)
  return null
}
