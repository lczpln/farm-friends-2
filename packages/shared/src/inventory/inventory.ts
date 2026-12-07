import type { ItemStack } from '../player/PlayerDoc'

/**
 * The bag: one stack per item and quality. Synchronous helpers on PlayerDoc.inventory. No capacity yet (the barn
 * repair grows it later, design 4).
 */
export function countOf(inventory: readonly ItemStack[], itemId: string, quality = 0): number {
  return inventory.find((s) => s.itemId === itemId && s.quality === quality)?.qty ?? 0
}

/** Units of an item over all qualities. */
export function totalOf(inventory: readonly ItemStack[], itemId: string): number {
  let total = 0
  for (const stack of inventory) if (stack.itemId === itemId) total += stack.qty
  return total
}

export function addItem(inventory: ItemStack[], itemId: string, qty: number, quality = 0): void {
  if (qty <= 0) return
  const stack = inventory.find((s) => s.itemId === itemId && s.quality === quality)
  if (stack) stack.qty += qty
  else inventory.push({ itemId, quality, qty })
}

/** Removes units if the stack holds them all; returns whether it did. Empty stacks leave the bag. */
export function removeItem(inventory: ItemStack[], itemId: string, qty: number, quality = 0): boolean {
  const index = inventory.findIndex((s) => s.itemId === itemId && s.quality === quality)
  const stack = inventory[index]
  if (!stack || qty <= 0 || stack.qty < qty) return false
  stack.qty -= qty
  if (stack.qty === 0) inventory.splice(index, 1)
  return true
}
