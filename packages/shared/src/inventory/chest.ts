import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { PlayerDoc } from '../player/PlayerDoc'
import { putInChest, storeMatching, takeFromChest } from './bag'

/**
 * The Baú beside the farmhouse door (#410): the rules of its three commands. A tapped stack moves as far as it fits
 * (topping up the same item and stars first, then a free slot); what does not fit stays where it was. With a quantity, move
 * exactly that many or leave both sides alone.
 */

/** Moves the Bolsa's stack at `index` into the Baú. */
export function storeInChest(doc: PlayerDoc, index: number, qty?: number): FarmRefusal | null {
  const stack = doc.inventory[index]
  if (!stack) return FARM_REFUSAL.noStack
  if (qty !== undefined && (!Number.isSafeInteger(qty) || qty < 1 || qty > stack.qty))
    return FARM_REFUSAL.notEnoughItems
  return putInChest(doc, index, qty) > 0 ? null : FARM_REFUSAL.chestFull
}

/** Moves the Baú's stack at `index` into the Bolsa. */
export function takeOutOfChest(doc: PlayerDoc, index: number, qty?: number): FarmRefusal | null {
  const stack = doc.chest[index]
  if (!stack) return FARM_REFUSAL.noStack
  if (qty !== undefined && (!Number.isSafeInteger(qty) || qty < 1 || qty > stack.qty))
    return FARM_REFUSAL.notEnoughItems
  return takeFromChest(doc, index, qty) > 0 ? null : FARM_REFUSAL.bagFull
}

/** "Guardar iguais": every Bolsa stack whose item and stars already sit in the Baú goes there. */
export function storeMatchingInChest(doc: PlayerDoc): FarmRefusal | null {
  return storeMatching(doc) > 0 ? null : FARM_REFUSAL.nothingToStore
}
