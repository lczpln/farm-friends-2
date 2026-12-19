import { describe, expect, it } from 'vitest'
import { INVENTORY } from '../constants/inventory'
import type { ItemStack } from '../player/PlayerDoc'
import { addItem, countOf, fitsIn, moveStack, removeItem, roomFor, totalOf } from './inventory'

/** A bag with `slots` slots taken, each a different item. */
function bagOf(slots: number): ItemStack[] {
  return Array.from({ length: slots }, (_, i) => ({ itemId: `item-${i}`, quality: 0, qty: 1 }))
}

describe('inventory', () => {
  it('stacks by item and quality', () => {
    const bag: ItemStack[] = []
    addItem(bag, 'milho', 2)
    addItem(bag, 'milho', 3)
    addItem(bag, 'milho', 1, 2)
    expect(countOf(bag, 'milho')).toBe(5)
    expect(countOf(bag, 'milho', 2)).toBe(1)
    expect(totalOf(bag, 'milho')).toBe(6)
    expect(bag).toHaveLength(2)
  })

  it('removes only what is there and drops empty stacks', () => {
    const bag: ItemStack[] = [{ itemId: 'semente-milho', quality: 0, qty: 2 }]
    expect(removeItem(bag, 'semente-milho', 3)).toBe(false)
    expect(removeItem(bag, 'semente-milho', 2)).toBe(true)
    expect(bag).toEqual([])
  })

  it('holds 99 in one slot; 100 of one item takes 2 slots', () => {
    const bag: ItemStack[] = []
    addItem(bag, 'milho', INVENTORY.stackMax)
    expect(bag).toHaveLength(1)
    addItem(bag, 'milho', 1)
    expect(bag.map((stack) => stack.qty)).toEqual([99, 1])
  })

  it('tops a stack of 97 up to 99 and opens a new slot with the rest', () => {
    const bag: ItemStack[] = [{ itemId: 'milho', quality: 0, qty: 97 }]
    addItem(bag, 'milho', 4)
    expect(bag.map((stack) => stack.qty)).toEqual([99, 2])
  })

  it('removes across slots of the same item, the smallest first', () => {
    const bag: ItemStack[] = [
      { itemId: 'milho', quality: 0, qty: 99 },
      { itemId: 'milho', quality: 0, qty: 3 },
    ]
    expect(removeItem(bag, 'milho', 5)).toBe(true)
    expect(bag).toEqual([{ itemId: 'milho', quality: 0, qty: 97 }])
  })

  it('refuses a 21st new item in a 20-slot bag, and a harvest of 4 onto 97 with no free slot', () => {
    const full = bagOf(INVENTORY.bagSlots)
    expect(fitsIn(full, INVENTORY.bagSlots, [{ itemId: 'milho', qty: 1 }])).toBe(false)
    full[0] = { itemId: 'milho', quality: 0, qty: 97 }
    expect(fitsIn(full, INVENTORY.bagSlots, [{ itemId: 'milho', qty: 2 }])).toBe(true)
    expect(fitsIn(full, INVENTORY.bagSlots, [{ itemId: 'milho', qty: 4 }])).toBe(false)
    expect(full[0]!.qty).toBe(97)
  })

  it('keeps the same item at 0 and 2 stars in 2 slots', () => {
    const bag = bagOf(INVENTORY.bagSlots - 1)
    bag.push({ itemId: 'milho', quality: 0, qty: 1 })
    expect(fitsIn(bag, INVENTORY.bagSlots, [{ itemId: 'milho', qty: 1, quality: 0 }])).toBe(true)
    expect(fitsIn(bag, INVENTORY.bagSlots, [{ itemId: 'milho', qty: 1, quality: 2 }])).toBe(false)
  })

  it('counts what leaves before what comes', () => {
    const bag = bagOf(INVENTORY.bagSlots)
    expect(fitsIn(bag, INVENTORY.bagSlots, [{ itemId: 'racao', qty: 2 }], [{ itemId: 'item-0', qty: 1 }])).toBe(true)
  })

  it('blocks even top-ups while an old save is over its limit', () => {
    const bag = bagOf(INVENTORY.bagSlots + 2)
    expect(fitsIn(bag, INVENTORY.bagSlots, [{ itemId: 'item-3', qty: 5 }])).toBe(false)
    expect(roomFor(bag, INVENTORY.bagSlots, 'item-3')).toBe(0)
    expect(fitsIn(bag, INVENTORY.bagSlots, [{ itemId: 'novo', qty: 1 }])).toBe(false)
  })

  it('knows the room for an item: partial slots plus free slots', () => {
    const bag: ItemStack[] = [{ itemId: 'milho', quality: 0, qty: 90 }]
    expect(roomFor(bag, 2, 'milho')).toBe(9 + 99)
  })

  it('moves a stack: tops up, then takes a slot, then leaves the rest', () => {
    const from: ItemStack[] = [{ itemId: 'milho', quality: 0, qty: 50 }]
    const to: ItemStack[] = [...bagOf(1), { itemId: 'milho', quality: 0, qty: 90 }]
    expect(moveStack(from, 0, to, 3)).toBe(50)
    expect(to.slice(1).map((stack) => stack.qty)).toEqual([99, 41])
    expect(from).toEqual([])

    const more: ItemStack[] = [{ itemId: 'milho', quality: 0, qty: 99 }]
    expect(moveStack(more, 0, to, 3)).toBe(58)
    expect(more).toEqual([{ itemId: 'milho', quality: 0, qty: 41 }])
    expect(moveStack(more, 0, to, 3)).toBe(0)
  })
})
