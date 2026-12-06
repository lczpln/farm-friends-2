import { describe, expect, it } from 'vitest'
import type { ItemStack } from '../player/PlayerDoc'
import { addItem, countOf, removeItem, totalOf } from './inventory'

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
})
