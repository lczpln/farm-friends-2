import { CHEST_STEPS, type ChestStep } from '../constants/inventory'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import type { PlayerDoc } from '../player/PlayerDoc'
import { putInChest, storeMatching, takeFromChest } from './bag'

/**
 * The Baú beside the farmhouse door (#410): the rules of its commands. A tapped stack moves as far as it fits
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

/** The Baú's next step (#409), or undefined once it is at its largest. */
export function nextChestStep(doc: PlayerDoc): ChestStep | undefined {
  return CHEST_STEPS[doc.chestLevel]
}

/** What stops the player from paying for the next step. */
export function checkBuyChestStep(doc: PlayerDoc): FarmRefusal | null {
  const step = nextChestStep(doc)
  if (!step) return FARM_REFUSAL.chestLargest
  if (doc.progress.level < step.level) return FARM_REFUSAL.chestLocked
  return doc.wallet.reis < step.price ? FARM_REFUSAL.notEnoughMoney : null
}

/** Pays the next step: the Baú has its slots at once. A refusal changes nothing. */
export function buyChestStep(doc: PlayerDoc): FarmRefusal | null {
  const refusal = checkBuyChestStep(doc)
  if (refusal) return refusal
  doc.wallet.reis -= nextChestStep(doc)!.price
  doc.chestLevel += 1
  return null
}
