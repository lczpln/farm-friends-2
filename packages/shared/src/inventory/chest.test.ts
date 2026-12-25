import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CHEST_STEPS, INVENTORY } from '../constants/inventory'
import { FARM_REFUSAL } from '../farming/plots'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { fillBag } from './testBag'
import { chestSlotsOf } from './bag'
import { buyChestStep, storeInChest, storeMatchingInChest, takeOutOfChest } from './chest'

function newDoc() {
  return createPlayerDoc({
    id: 'user-1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'serra', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 4, y: 6 },
    now: 0,
  })
}

describe('the Baú commands (#410)', () => {
  it('moves a chosen quantity both ways at its own quality, refusing stale quantities atomically', () => {
    const doc = newDoc()
    doc.inventory = [{ itemId: 'milho', quality: 2, qty: 9 }]
    expect(storeInChest(doc, 0, 5)).toBeNull()
    expect(takeOutOfChest(doc, 0, 2)).toBeNull()
    for (const qty of [7, -1, 0, 1.5, NaN]) {
      expect(storeInChest(doc, 0, qty)).toBe(FARM_REFUSAL.notEnoughItems)
      expect(takeOutOfChest(doc, 0, qty)).toBe(FARM_REFUSAL.notEnoughItems)
    }
    expect(doc.inventory).toEqual([{ itemId: 'milho', quality: 2, qty: 6 }])
    expect(doc.chest).toEqual([{ itemId: 'milho', quality: 2, qty: 3 }])
  })

  it('refuse a place with no stack', () => {
    const doc = newDoc()
    expect(storeInChest(doc, 40)).toBe(FARM_REFUSAL.noStack)
    expect(takeOutOfChest(doc, 0)).toBe(FARM_REFUSAL.noStack)
  })

  it('move what fits and refuse only when nothing could move', () => {
    const doc = newDoc()
    doc.inventory = [{ itemId: 'milho', quality: 0, qty: 3 }]
    doc.chest = Array.from({ length: INVENTORY.chestSlots }, (_, i) => ({ itemId: `item-${i}`, quality: 0, qty: 1 }))
    expect(storeInChest(doc, 0)).toBe(FARM_REFUSAL.chestFull)
    expect(doc.inventory).toEqual([{ itemId: 'milho', quality: 0, qty: 3 }])
    doc.chest[0] = { itemId: 'milho', quality: 0, qty: 98 }
    expect(storeInChest(doc, 0, 2)).toBe(FARM_REFUSAL.chestFull)
    expect(storeInChest(doc, 0)).toBeNull()
    expect(doc.inventory).toEqual([{ itemId: 'milho', quality: 0, qty: 2 }])
  })

  it('refuse taking out into a full Bolsa', () => {
    const doc = newDoc()
    fillBag(doc)
    doc.chest = [{ itemId: 'pedra', quality: 0, qty: 5 }]
    expect(takeOutOfChest(doc, 0)).toBe(FARM_REFUSAL.bagFull)
    expect(doc.chest).toEqual([{ itemId: 'pedra', quality: 0, qty: 5 }])
  })

  it('"Guardar iguais" says when nothing matched', () => {
    const doc = newDoc()
    doc.inventory = [{ itemId: 'milho', quality: 0, qty: 3 }]
    doc.chest = [{ itemId: 'milho', quality: 1, qty: 3 }]
    expect(storeMatchingInChest(doc)).toBe(FARM_REFUSAL.nothingToStore)
    doc.chest.push({ itemId: 'milho', quality: 0, qty: 1 })
    expect(storeMatchingInChest(doc)).toBeNull()
    expect(doc.inventory).toEqual([])
  })
})

describe('the bigger Baú (#409)', () => {
  it('pays each step once, in order, and has its slots at once', () => {
    const doc = newDoc()
    expect(chestSlotsOf(doc)).toBe(INVENTORY.chestSlots)
    for (const step of CHEST_STEPS) {
      doc.progress.level = step.level
      doc.wallet.reis = step.price + 7
      expect(buyChestStep(doc)).toBeNull()
      expect(doc.wallet.reis).toBe(7)
      expect(chestSlotsOf(doc)).toBe(step.slots)
    }
    doc.wallet.reis = 1_000_000
    expect(buyChestStep(doc)).toBe(FARM_REFUSAL.chestLargest)
    expect(doc.wallet.reis).toBe(1_000_000)
  })

  it('refuses below the Nível or short of réis, changing nothing', () => {
    const doc = newDoc()
    const [first] = CHEST_STEPS
    doc.progress.level = first!.level - 1
    doc.wallet.reis = first!.price
    expect(buyChestStep(doc)).toBe(FARM_REFUSAL.chestLocked)
    doc.progress.level = first!.level
    doc.wallet.reis = first!.price - 1
    expect(buyChestStep(doc)).toBe(FARM_REFUSAL.notEnoughMoney)
    expect(doc).toMatchObject({ chestLevel: 0, wallet: { reis: first!.price - 1 } })
  })

  it('takes new stacks in the slots it gained, by hand and by "Guardar iguais"', () => {
    const doc = newDoc()
    doc.chest = Array.from({ length: INVENTORY.chestSlots }, (_, i) => ({ itemId: `item-${i}`, quality: 0, qty: 99 }))
    doc.inventory = [
      { itemId: 'milho', quality: 0, qty: 3 },
      { itemId: 'item-0', quality: 0, qty: 5 },
    ]
    expect(storeInChest(doc, 0)).toBe(FARM_REFUSAL.chestFull)
    expect(storeMatchingInChest(doc)).toBe(FARM_REFUSAL.nothingToStore)
    doc.chestLevel = 1
    expect(storeInChest(doc, 0)).toBeNull()
    expect(storeMatchingInChest(doc)).toBeNull()
    expect(doc.inventory).toEqual([])
    expect(doc.chest).toHaveLength(INVENTORY.chestSlots + 2)
  })
})
