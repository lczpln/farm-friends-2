import { addItem, createPlayerDoc, defaultStarterLook } from '@ff2/shared'
import { expect, it, vi } from 'vitest'
import { receiptOf } from '../ui/bag/shopModel'
import { createBagView } from './bagViews'

it('shows the grown tree on saplings and keeps the usual fruit price in the same bag', () => {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: 0,
  })
  doc.progress.level = 12
  addItem(doc.inventory, 'muda-parreira', 1)
  addItem(doc.inventory, 'fruta-uva', 2)
  const hold = vi.fn()
  const view = createBagView(doc, { holdSeed: hold })
  const sapling = view.entries().find((e) => e.itemId === 'muda-parreira')!
  const fruit = view.entries().find((e) => e.itemId === 'fruta-uva')!
  expect(sapling.previewFrame).toBe('parreira')
  expect(receiptOf(view, sapling, 1, view.dealOf(sapling)).lines).toContainEqual(['3 espaços entre pés'])
  expect(receiptOf(view, fruit, 2, view.dealOf(fruit)).lines).toContainEqual(['Total 130', { icon: 'moeda' }])
  view.actionOf!(sapling)!.run!(1, { x: 0, y: 0 })
  expect(hold).toHaveBeenCalledWith(sapling.itemId)
})
