import { fishingGearEquipped } from '../fishing/gear'
import { INVENTORY } from '../constants/inventory'
import { QUALITY_TIERS } from '../constants/player'
import type { PlayerDoc } from '../player/PlayerDoc'
import { fitsIn, moveStack, type ItemUnits } from './inventory'

/**
 * The Bolsa's limit (#410): every action that puts items in the Bolsa first asks `fitsInBag` for all of its units,
 * and does nothing at all when they do not fit (no energy spent, nothing broken, nothing paid).
 */
export function fitsInBag(doc: PlayerDoc, add: readonly ItemUnits[], remove: readonly ItemUnits[] = []): boolean {
  const held = doc.steal.visit?.last
  return fitsIn(doc.inventory, INVENTORY.bagSlots, held ? [...add, held] : add, remove)
}

/** Whether the Bolsa has every slot taken (the HUD's red pip). */
export function isBagFull(doc: PlayerDoc): boolean {
  return !hasFreeBagSlot(doc)
}

/** Whether the Bolsa has a free slot: what casting the rod asks, since the fish and its stars are not known yet. */
export function hasFreeBagSlot(doc: PlayerDoc): boolean {
  return doc.steal.visit?.last ? fitsInBag(doc, [UNPICKED_ITEM]) : doc.inventory.length < INVENTORY.bagSlots
}

/** Moves the Bolsa's stack at `index` into the Baú; returns the units moved (0 = the Baú has no room for it). */
export function putInChest(doc: PlayerDoc, index: number, qty?: number): number {
  const item = doc.inventory[index]
  if (item && fishingGearEquipped(doc, item.itemId)) return 0
  return moveStack(doc.inventory, index, doc.chest, INVENTORY.chestSlots, qty)
}

/** Moves the Baú's stack at `index` into the Bolsa; returns the units moved (0 = the Bolsa has no room for it). */
export function takeFromChest(doc: PlayerDoc, index: number, qty?: number): number {
  return moveStack(doc.chest, index, doc.inventory, INVENTORY.bagSlots, qty)
}

/**
 * "Guardar iguais": every Bolsa stack whose item and stars already sit in the Baú goes there, topping those up (and
 * taking free slots for the rest). Returns the units moved.
 */
export function storeMatching(doc: PlayerDoc): number {
  let moved = 0
  for (let index = doc.inventory.length - 1; index >= 0; index--) {
    const stack = doc.inventory[index]!
    const matches = doc.chest.some((kept) => kept.itemId === stack.itemId && kept.quality === stack.quality)
    if (matches) moved += putInChest(doc, index)
  }
  return moved
}

/**
 * Whether `qty` units of an item fit whatever stars the dice give them (a harvest, a stolen unit, a fish): the check
 * never depends on the roll, so a nearly full Bolsa can't be used to pick the stars.
 */
export function fitsInBagAtAnyQuality(doc: PlayerDoc, itemId: string, qty: number): boolean {
  for (let quality = 0; quality < QUALITY_TIERS; quality++) {
    if (!fitsInBag(doc, [{ itemId, qty, quality }])) return false
  }
  return true
}

/** A unit of an item the dice have not picked yet (a seed found in the weeds): it may only go in a free slot. */
export const UNPICKED_ITEM: ItemUnits = { itemId: '', qty: 1 }
