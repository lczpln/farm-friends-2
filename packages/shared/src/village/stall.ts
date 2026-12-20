import { BUILD_ID } from '../constants/builds'
import { COOP_BUILDS, HEN_PRICE, RACAO_PRICE } from '../constants/coop'
import { newHen } from '../coop/coop'
import { fitsInBag } from '../inventory/bag'
import { COOP_ITEM_ID } from '../items/coop'
import { isRodItem } from '../fishing/catalogue'
import { buySeed, checkSell, FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { addItem, countOf, removeItem } from '../inventory/inventory'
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
 * What Tia Lurdinha pays for one unit of a stack: 50% of Danilo's price at its quality, rounded half up per unit (#350),
 * so the footer's receipt (qty X unit) always adds up to what she pays.
 */
export function stallUnitPrice(stack: Pick<ItemStack, 'itemId' | 'quality'>): number {
  // Ana's replacement tools already carry their half-price resale value.
  if (isRodItem(stack.itemId)) return itemInfo(stack.itemId)?.sellPrice ?? 0
  return Math.floor(priceAtQuality(itemInfo(stack.itemId)?.sellPrice ?? 0, stack.quality) * STALL_PRICE_RATIO + 0.5)
}

/** What Tia Lurdinha pays for a list of stacks: each stack's unit price times its quantity, summed. */
export function stallQuote(items: readonly ItemStack[]): number {
  let total = 0
  for (const stack of items) {
    if (stack.qty <= 0) continue
    total += stallUnitPrice(stack) * stack.qty
  }
  return total
}

export interface StallSaleOutcome {
  reis: number
  refusal: FarmRefusal | null
}

/**
 * Sells `items` on the spot at Tia Lurdinha's stall. Refuses `stall-closed` outside 05:00-19:00 Brasília or when
 * she is not at her post. Pays `stallQuote`: half Danilo's price per unit, rounded half up per unit.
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

/** Buys `qty` of seeds or feed at Tia Lurdinha's stall at village price; refused `stall-closed` at night or away from post. */
export function buySeedAtStall(
  doc: PlayerDoc,
  seedId: string,
  qty: number,
  now: EpochMs,
  atPost = true,
): FarmRefusal | null {
  if (!atPost || !isStallOpenAt(now)) return FARM_REFUSAL.stallClosed
  if (seedId !== COOP_ITEM_ID.racao) return buySeed(doc, seedId, qty)
  if (!Number.isSafeInteger(qty) || qty < 1) return FARM_REFUSAL.noFeed
  if (doc.wallet.reis < RACAO_PRICE * qty) return FARM_REFUSAL.notEnoughMoney
  if (!fitsInBag(doc, [{ itemId: seedId, qty }])) return FARM_REFUSAL.bagFull
  doc.wallet.reis -= RACAO_PRICE * qty
  addItem(doc.inventory, seedId, qty)
  return null
}

/** The level of Tio's first coop (#229). */
export const HEN_UNLOCK_LEVEL = COOP_BUILDS[BUILD_ID.coop4].nivel

export type HenRefusal =
  | typeof FARM_REFUSAL.locked
  | 'no-coop'
  | 'coop-full'
  | typeof FARM_REFUSAL.notEnoughMoney
  | typeof FARM_REFUSAL.stallClosed

/** Both the shop's button and the server use the same requirements. */
export function checkHenPurchase(doc: PlayerDoc): HenRefusal | null {
  if (doc.progress.level < HEN_UNLOCK_LEVEL) return FARM_REFUSAL.locked
  const { size, hens } = doc.coop
  if (!size) return 'no-coop'
  if (hens.length >= size) return 'coop-full'
  if (doc.wallet.reis < HEN_PRICE) return FARM_REFUSAL.notEnoughMoney
  return null
}

/** Hens arrive directly in the coop, even when the bag is full. */
export function buyHen(doc: PlayerDoc, now: EpochMs, atPost: boolean): HenRefusal | null {
  if (!atPost || !isStallOpenAt(now)) return FARM_REFUSAL.stallClosed
  const refusal = checkHenPurchase(doc)
  if (refusal) return refusal
  const { hens } = doc.coop
  doc.wallet.reis -= HEN_PRICE
  hens.push(newHen(1 + Math.max(-1, ...hens.map((h) => h.id))))
  return null
}
