import { expect, it } from 'vitest'
import { CHAMPIONSHIP_TROPHY } from '../constants/championship'
import { FENCE_ITEM } from '../constants/fence'
import { RARE_ID, RARE_MOST } from '../constants/rares'
import { REPUTATION_PERKS } from '../constants/reputation'
import { DECORATION_SALE } from '../constants/decorationSale'
import { collectShipping, shipItem } from '../farming/shipping'
import { addItem } from '../inventory/inventory'
import { itemInfo } from '../items/catalogue'
import { canGoOnStall } from '../stall/stall'
import { defaultStarterLook } from '../account'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { DAY_MS } from '../constants/time'
import { DECORATION } from './catalogue'
import { mayHaveAnother } from './rares'

const createTestDoc = () =>
  createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 10, y: 10 },
    now: 0,
  })

it('sells every decoration to Danilo at the approved prices, never on the stall (Lucas 2026-12-31)', () => {
  const price = (id: string) => itemInfo(id)!.sellPrice
  expect(price('ipe-amarelo')).toBe(85_000)
  expect(price(FENCE_ITEM.run)).toBe(10)
  expect(price(RARE_ID.lantern)).toBe(10_000)
  expect([RARE_ID.chime, RARE_ID.nest, CHAMPIONSHIP_TROPHY].map(price)).toEqual([1_000, 1_000, 1_000])
  for (const { id } of DECORATION) {
    const doc = createTestDoc()
    addItem(doc.inventory, id, 1)
    expect(canGoOnStall(doc, id), id).toBe(false)
    expect(shipItem(doc, id, 1, 0, 0), id).toBeNull()
    expect(collectShipping(doc, DAY_MS), id).toBe(price(id))
  }
  // Nobody buys to resell, whatever their reputation.
  expect(DECORATION_SALE.shareOfPrice).toBeLessThan(1 - REPUTATION_PERKS.shopDiscount)
})

it("counts a rare one in Danilo's box, as it may still be taken back", () => {
  const doc = createTestDoc()
  addItem(doc.inventory, RARE_ID.nest, RARE_MOST[RARE_ID.nest])
  shipItem(doc, RARE_ID.nest, 1, 0, 0)
  expect(mayHaveAnother(doc, RARE_ID.nest)).toBe(false)
})
