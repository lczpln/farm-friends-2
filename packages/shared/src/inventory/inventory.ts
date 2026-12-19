import { INVENTORY } from '../constants/inventory'
import { isDecorationId } from '../decoration/catalogue'
import type { ItemStack } from '../player/PlayerDoc'

/**
 * A list of slots (the Bolsa, the Baú, the shipping box): each stack is one item at one quality, up to
 * `INVENTORY.stackMax` units; the same item and quality fills its partial slots before it takes a new one (#410).
 * Synchronous helpers. Slot limits are the caller's: `fitsIn` before `addItem` (the Bolsa's in `bag.ts`).
 */

/** Something to add to or take from a list of slots. */
export interface ItemUnits {
  itemId: string
  qty: number
  quality?: number
}

function sameStack(stack: ItemStack, itemId: string, quality: number): boolean {
  return stack.itemId === itemId && stack.quality === quality
}

/** Units of an item at one quality, over all its slots. */
export function countOf(inventory: readonly ItemStack[], itemId: string, quality = 0): number {
  let total = 0
  for (const stack of inventory) if (sameStack(stack, itemId, quality)) total += stack.qty
  return total
}

/** Units of an item over all qualities. */
export function totalOf(inventory: readonly ItemStack[], itemId: string): number {
  let total = 0
  for (const stack of inventory) if (stack.itemId === itemId) total += stack.qty
  return total
}

/** Tops up the partial slots of the same item and quality, then opens new slots. Never refuses: check first. */
export function addItem(inventory: ItemStack[], itemId: string, qty: number, quality = 0): void {
  let left = qty
  for (const stack of inventory) {
    if (left <= 0) return
    if (!sameStack(stack, itemId, quality) || stack.qty >= INVENTORY.stackMax) continue
    const topUp = Math.min(left, INVENTORY.stackMax - stack.qty)
    stack.qty += topUp
    left -= topUp
  }
  while (left > 0) {
    const fill = Math.min(left, INVENTORY.stackMax)
    inventory.push({ itemId, quality, qty: fill })
    left -= fill
  }
}

/**
 * Removes units if the list holds them all, from its last (smallest) slots of that item first; returns whether it
 * did. Empty slots leave the list.
 */
export function removeItem(inventory: ItemStack[], itemId: string, qty: number, quality = 0): boolean {
  if (qty <= 0 || countOf(inventory, itemId, quality) < qty) return false
  let left = qty
  for (let index = inventory.length - 1; index >= 0 && left > 0; index--) {
    const stack = inventory[index]!
    if (!sameStack(stack, itemId, quality)) continue
    const taken = Math.min(left, stack.qty)
    stack.qty -= taken
    left -= taken
    if (stack.qty === 0) inventory.splice(index, 1)
  }
  return true
}

/** Units of an item at one quality that still fit: the room in its partial slots plus the free slots. */
export function roomFor(inventory: readonly ItemStack[], slots: number, itemId: string, quality = 0): number {
  // One slot per decoration id (#280), including transfers between Bolsa and Baú.
  if (isDecorationId(itemId)) {
    const stack = inventory.find((entry) => entry.itemId === itemId)
    if (stack) return stack.quality === quality ? Math.max(0, INVENTORY.stackMax - stack.qty) : 0
    return inventory.length < slots ? INVENTORY.stackMax : 0
  }
  let room = Math.max(0, slots - inventory.length) * INVENTORY.stackMax
  for (const stack of inventory) {
    if (sameStack(stack, itemId, quality)) room += Math.max(0, INVENTORY.stackMax - stack.qty)
  }
  return room
}

/**
 * Whether every unit of `add` fits once `remove` has left (fits or nothing, #410). Topping up partial slots always
 * fits, even in a list over its limit (an old save); a new slot needs one free under `slots`.
 */
export function fitsIn(
  inventory: readonly ItemStack[],
  slots: number,
  add: readonly ItemUnits[],
  remove: readonly ItemUnits[] = [],
): boolean {
  const trial = inventory.map((stack) => ({ ...stack }))
  for (const item of remove) removeItem(trial, item.itemId, item.qty, item.quality ?? 0)
  const before = trial.length
  for (const item of add) {
    if (isDecorationId(item.itemId) && item.qty > roomFor(trial, slots, item.itemId, item.quality)) return false
    addItem(trial, item.itemId, item.qty, item.quality ?? 0)
  }
  return trial.length === before || trial.length <= slots
}

/**
 * Moves the stack at `index` of `from` into `to` (`toSlots` slots): it tops up partial slots, then takes free ones;
 * what does not fit stays. An explicit quantity moves only if the whole request fits. Returns the units moved (0 = nothing fits, nothing changed).
 */
export function moveStack(from: ItemStack[], index: number, to: ItemStack[], toSlots: number, qty?: number): number {
  const stack = from[index]
  if (!stack) return 0
  const available = Math.min(stack.qty, roomFor(to, toSlots, stack.itemId, stack.quality))
  if (qty !== undefined && (!Number.isSafeInteger(qty) || qty > available)) return 0
  const moved = qty ?? available
  if (moved <= 0) return 0
  addItem(to, stack.itemId, moved, stack.quality)
  stack.qty -= moved
  if (stack.qty === 0) from.splice(index, 1)
  return moved
}
