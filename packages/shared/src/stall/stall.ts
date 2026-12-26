import { STALL } from '../constants/stall'
import { checkSell } from '../farming/plots'
import { fishingGearLocked, ownsRod } from '../fishing/gear'
import { fitsInBag } from '../inventory/bag'
import { addItem, removeItem } from '../inventory/inventory'
import { isSellableItem, itemInfo } from '../items/catalogue'
import type { EpochMs, PlayerDoc, StallSale, StallSlot } from '../player/PlayerDoc'
import { dayIncomeAt } from '../progress/dayIncome'
import { priceAtQuality } from '../quality/quality'
import { countToday, countToward } from '../social/theft'

/**
 * The stall before a farm's gate (#756). A sale never pays the owner at once: the réis wait on the slot, in the owner's
 * doc, until they collect them there. The server decides everything; it also checks who stands by which stall.
 */

/** Why something at a stall cannot happen. */
export const STALL_REFUSAL = {
  /** Nothing on that slot. */
  emptySlot: 'stall-empty-slot',
  /** Every slot has an item, or réis waiting. */
  full: 'stall-full',
  notSellable: 'stall-not-sellable',
  notEnoughItems: 'stall-not-enough-items',
  /** The price is outside the band, or not whole réis. */
  badPrice: 'stall-bad-price',
  bagFull: 'stall-bag-full',
  /** No réis wait there. */
  nothingToCollect: 'stall-nothing-to-collect',
  ownStall: 'stall-own',
  /** The slot no longer holds what the buyer saw, at that price. */
  gone: 'stall-gone',
  /** The buyer already owns that rod. */
  alreadyOwned: 'stall-already-owned',
  notEnoughMoney: 'stall-not-enough-money',
  buyerDayLimit: 'stall-buyer-day-limit',
  buyerStallLimit: 'stall-buyer-stall-limit',
  /** The seller has earned all a day allows over Danilo's prices. */
  sellerLimit: 'stall-seller-limit',
} as const
export type StallRefusal = (typeof STALL_REFUSAL)[keyof typeof STALL_REFUSAL]

/** An item of the Bolsa on its way to the stall, `price` réis each. */
export interface StallOffer {
  itemId: string
  quality: number
  qty: number
  price: number
}

/** What a buyer asks for: the slot and what they saw on it, so a slot that changed meanwhile sells nothing. */
export interface StallOrder extends StallOffer {
  slot: number
}

export interface PriceBand {
  min: number
  max: number
}

// --- The price ----------------------------------------------------------------------------------------------------

/** What Danilo pays for one with these stars: the base of the stall's prices. */
export function stallReferencePrice(itemId: string, quality: number): number {
  return priceAtQuality(itemInfo(itemId)?.sellPrice ?? 0, quality)
}

/** The prices the owner may ask for one, in whole réis. */
export function stallPriceBand(itemId: string, quality: number): PriceBand {
  const reference = stallReferencePrice(itemId, quality)
  return { min: Math.ceil(reference * STALL.priceBand.min), max: Math.floor(reference * STALL.priceBand.max) }
}

/** Whether this player may ever put the item on their stall: it has a price and is not a tool that stays with them. */
export function canGoOnStall(doc: PlayerDoc, itemId: string): boolean {
  return isSellableItem(itemId) && !fishingGearLocked(doc, itemId) && stallReferencePrice(itemId, 0) > 0
}

// --- The owner ----------------------------------------------------------------------------------------------------

export function checkPutOnStall(doc: PlayerDoc, offer: StallOffer): StallRefusal | null {
  const { itemId, quality, qty, price } = offer
  if (!canGoOnStall(doc, itemId)) return STALL_REFUSAL.notSellable
  if (checkSell(doc, itemId, qty, quality)) return STALL_REFUSAL.notEnoughItems
  const band = stallPriceBand(itemId, quality)
  if (!Number.isSafeInteger(price) || price < band.min || price > band.max) return STALL_REFUSAL.badPrice
  if (!doc.stall.slots.includes(null)) return STALL_REFUSAL.full
  return null
}

/** Moves units from the Bolsa to the first free slot, at the owner's price. */
export function putOnStall(doc: PlayerDoc, offer: StallOffer): StallRefusal | null {
  const refusal = checkPutOnStall(doc, offer)
  if (refusal) return refusal
  const { itemId, quality, qty, price } = offer
  removeItem(doc.inventory, itemId, qty, quality)
  doc.stall.slots[doc.stall.slots.indexOf(null)] = { itemId, quality, qty, price, sold: 0 }
  return null
}

/** Réis waiting on a slot. */
export function slotEarnings(slot: StallSlot | null | undefined): number {
  return slot ? slot.sold * slot.price : 0
}

/** Réis waiting on the whole stall: over 0, the owner sees the coin balloon. */
export function stallEarnings(doc: PlayerDoc): number {
  return doc.stall.slots.reduce((total, slot) => total + slotEarnings(slot), 0)
}

/** Whether anything is for sale: the sign says ABERTO. */
export function isStallOpen(doc: PlayerDoc): boolean {
  return doc.stall.slots.some((slot) => slot !== null && slot.qty > 0)
}

export function checkWithdraw(doc: PlayerDoc, index: number, qty: number): StallRefusal | null {
  const slot = doc.stall.slots[index]
  if (!slot || slot.qty === 0) return STALL_REFUSAL.emptySlot
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > slot.qty) return STALL_REFUSAL.notEnoughItems
  if (!fitsInBag(doc, [{ itemId: slot.itemId, quality: slot.quality, qty }])) return STALL_REFUSAL.bagFull
  return null
}

/**
 * Takes unsold units back to the Bolsa. Taking the last ones also collects what the slot had sold, so it is free again.
 * Returns the réis collected.
 */
export function withdrawFromStall(doc: PlayerDoc, index: number, qty: number): number | StallRefusal {
  const refusal = checkWithdraw(doc, index, qty)
  if (refusal) return refusal
  const slot = doc.stall.slots[index]!
  addItem(doc.inventory, slot.itemId, qty, slot.quality)
  slot.qty -= qty
  return slot.qty === 0 ? takeEarnings(doc, index) : 0
}

/** Collects the réis of one slot; returns them. */
export function collectSlot(doc: PlayerDoc, index: number): number | StallRefusal {
  return slotEarnings(doc.stall.slots[index]) > 0 ? takeEarnings(doc, index) : STALL_REFUSAL.nothingToCollect
}

/** Collects the réis of every slot; returns them. */
export function collectStall(doc: PlayerDoc): number | StallRefusal {
  if (stallEarnings(doc) === 0) return STALL_REFUSAL.nothingToCollect
  return doc.stall.slots.reduce((total, _slot, index) => total + takeEarnings(doc, index), 0)
}

/** Pays the owner what a slot sold and frees it once nothing is left on it. */
function takeEarnings(doc: PlayerDoc, index: number): number {
  const slot = doc.stall.slots[index]
  if (!slot) return 0
  const reis = slotEarnings(slot)
  doc.wallet.reis += reis
  slot.sold = 0
  if (slot.qty === 0) doc.stall.slots[index] = null
  // Collected before reading the note of those sales: it would send the owner to a stall with nothing waiting.
  if (stallEarnings(doc) === 0) readStallSales(doc)
  return reis
}

/** The owner read the note of what sold while they were away. */
export function readStallSales(doc: PlayerDoc): void {
  doc.stall.unreadSales = []
}

// --- The buyer ----------------------------------------------------------------------------------------------------

/** Units this player may still buy today at that farm's stall: the tighter of the two caps. */
export function stallBuysLeft(buyer: PlayerDoc, farm: string, now: EpochMs): number {
  const { today, here } = stallBuysToday(buyer, farm, now)
  return Math.max(0, Math.min(STALL.perBuyerDay - today, STALL.perBuyerStallDay - here))
}

/** Units this player bought today at every stall, and at that farm's. */
export function stallBuysToday(buyer: PlayerDoc, farm: string, now: EpochMs): { today: number; here: number } {
  const from = buyer.stall.boughtFrom[farm]
  return { today: countToday(buyer.stall.boughtToday, now), here: from ? countToday(from, now) : 0 }
}

/** Réis the seller may still earn today over Danilo's prices. */
export function stallProfitLeft(seller: PlayerDoc, now: EpochMs): number {
  const limit = Math.floor(dayIncomeAt(seller.progress.level) * STALL.profitDayShare)
  return Math.max(0, limit - countToday(seller.stall.profitToday, now))
}

/** Réis over Danilo's price in one unit of the offer. */
function unitProfit({ itemId, quality, price }: StallOffer): number {
  return Math.max(0, price - stallReferencePrice(itemId, quality))
}

/** Why `buyer` cannot buy this now, or null when they can. */
export function checkBuyFromStall(
  seller: PlayerDoc,
  buyer: PlayerDoc,
  order: StallOrder,
  now: EpochMs,
): StallRefusal | null {
  if (seller.id === buyer.id) return STALL_REFUSAL.ownStall
  const { itemId, quality, qty, price } = order
  const slot = seller.stall.slots[order.slot]
  if (!slot || slot.itemId !== itemId || slot.quality !== quality || slot.price !== price) return STALL_REFUSAL.gone
  if (!Number.isSafeInteger(qty) || qty < 1) return STALL_REFUSAL.notEnoughItems
  if (qty > slot.qty) return STALL_REFUSAL.gone
  if (ownsRod(buyer, itemId)) return STALL_REFUSAL.alreadyOwned
  if (qty > STALL.perBuyerDay - countToday(buyer.stall.boughtToday, now)) return STALL_REFUSAL.buyerDayLimit
  if (qty > stallBuysLeft(buyer, seller.farm.name, now)) return STALL_REFUSAL.buyerStallLimit
  if (unitProfit(order) * qty > stallProfitLeft(seller, now)) return STALL_REFUSAL.sellerLimit
  if (buyer.wallet.reis < price * qty) return STALL_REFUSAL.notEnoughMoney
  if (!fitsInBag(buyer, [{ itemId, quality, qty }])) return STALL_REFUSAL.bagFull
  return null
}

/**
 * One sale, on both docs at once: the item and the réis change hands, and the réis stay on the slot. A seller who is
 * away gets a line in the note they read on coming back.
 */
export function buyFromStall(
  seller: PlayerDoc,
  buyer: PlayerDoc,
  order: StallOrder,
  buyerName: string,
  sellerAway: boolean,
  now: EpochMs,
): StallRefusal | null {
  const refusal = checkBuyFromStall(seller, buyer, order, now)
  if (refusal) return refusal
  const { itemId, quality, qty, price } = order
  const slot = seller.stall.slots[order.slot]!
  slot.qty -= qty
  slot.sold += qty
  buyer.wallet.reis -= price * qty
  addItem(buyer.inventory, itemId, qty, quality)
  countToward(seller.stall.profitToday, now, unitProfit(order) * qty)
  countToward(buyer.stall.boughtToday, now, qty)
  countBoughtFrom(buyer, seller.farm.name, qty, now)
  if (sellerAway) noteSale(seller, { name: buyerName, itemId, qty, reis: price * qty })
  return null
}

/** Counts the units toward that stall's cap, dropping the counts of other days. */
function countBoughtFrom(buyer: PlayerDoc, farm: string, qty: number, now: EpochMs): void {
  const { boughtFrom } = buyer.stall
  for (const [name, count] of Object.entries(boughtFrom)) if (countToday(count, now) === 0) delete boughtFrom[name]
  countToward((boughtFrom[farm] ??= { day: 0, count: 0 }), now, qty)
}

/** One line per buyer and item: buying the same again adds to it. */
function noteSale(seller: PlayerDoc, sale: StallSale): void {
  const line = seller.stall.unreadSales.find((note) => note.name === sale.name && note.itemId === sale.itemId)
  if (!line) {
    seller.stall.unreadSales.push(sale)
    return
  }
  line.qty += sale.qty
  line.reis += sale.reis
}
