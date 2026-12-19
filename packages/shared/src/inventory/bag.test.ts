import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { INVENTORY } from '../constants/inventory'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { PlayerDoc } from '../player/PlayerDoc'
import { putInChest, storeMatching, takeFromChest } from './bag'

function newDoc(): PlayerDoc {
  return createPlayerDoc({
    id: 'user-1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'serra', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 4, y: 6 },
    now: 0,
  })
}

describe('the Baú', () => {
  it('has 20 slots and stacks like the Bolsa', () => {
    const doc = newDoc()
    doc.chest = Array.from({ length: INVENTORY.chestSlots }, (_, i) => ({ itemId: `item-${i}`, quality: 0, qty: 1 }))
    doc.inventory = [{ itemId: 'milho', quality: 0, qty: 3 }]
    expect(putInChest(doc, 0)).toBe(0)
    expect(doc.inventory).toHaveLength(1)
    doc.chest[0] = { itemId: 'milho', quality: 0, qty: 98 }
    expect(putInChest(doc, 0)).toBe(1)
    expect(doc.inventory).toEqual([{ itemId: 'milho', quality: 0, qty: 2 }])
  })

  it('gives a stack back to the Bolsa', () => {
    const doc = newDoc()
    doc.chest = [{ itemId: 'pedra', quality: 0, qty: 30 }]
    expect(takeFromChest(doc, 0)).toBe(30)
    expect(doc.chest).toEqual([])
    expect(doc.inventory).toEqual([
      { itemId: 'ferramenta-vara', quality: 0, qty: 1 },
      { itemId: 'pedra', quality: 0, qty: 30 },
    ])
  })

  it('"Guardar iguais" moves only the stacks whose item and stars are in the Baú', () => {
    const doc = newDoc()
    doc.chest = [{ itemId: 'milho', quality: 1, qty: 10 }]
    doc.inventory = [
      { itemId: 'milho', quality: 1, qty: 5 },
      { itemId: 'milho', quality: 0, qty: 5 },
      { itemId: 'pedra', quality: 0, qty: 5 },
    ]
    expect(storeMatching(doc)).toBe(5)
    expect(doc.chest).toEqual([{ itemId: 'milho', quality: 1, qty: 15 }])
    expect(doc.inventory.map((stack) => stack.itemId)).toEqual(['milho', 'pedra'])
  })
})
