import { describe, expect, it } from 'vitest'
import {
  addItem,
  checkPlace,
  cloneDoc,
  collectShipping,
  DAY_MS,
  countOf,
  createPlayerDoc,
  defaultStarterLook,
  FARM_REFUSAL,
  HOUR_MS,
  INVENTORY,
  isVisitorCommand,
  itemInfo,
  MAX_QUALITY,
  MINUTE_MS,
  MONJOLO,
  OVEN,
  parsePlayerCommand,
  priceAtQuality,
  repairsView,
  shipItem,
  shippingValue,
  type GameMap,
} from '../index'
import { bake, collectBatch, eatBaked } from './oven'

const now = Date.UTC(2026, 11, 25, 22)
function farm() {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now,
  })
  doc.progress.level = 21
  doc.repairs.forno = 1
  doc.inventory = []
  return doc
}
describe('wood oven', () => {
  it('gives every dish at least ten energy and keeps the common gain at three réis per minute', () => {
    for (const recipe of OVEN.recipes) {
      expect(recipe.energy, recipe.name).toBeGreaterThanOrEqual(10)
      const costs = itemInfo(recipe.input)!.sellPrice * recipe.units + itemInfo(OVEN.fuel)!.sellPrice
      expect(recipe.price - costs, recipe.name).toBe(recipe.minutes * 3)
    }
  })
  it.each([
    ['amendoim-torrado', 'amendoim', 5, 16, 260, 10, 2, 2],
    ['milho-assado', 'milho', 2, 16, 619, 10, 1, 5],
    ['tilapia-assada', 'peixe-tilapia', 1, 18, 39, 10, 1, 8],
    ['broa-de-milho', 'fuba', 1, 16, 814, 11, 0, 10],
    ['batata-assada', 'batata', 2, 18, 789, 11, 2, 15],
    ['postas-de-dourado', 'peixe-dourado', 1, 21, 239, 11, 2, 20],
    ['doce-de-abobora', 'abobora', 1, 16, 959, 12, 1, 25],
    ['file-de-truta', 'peixe-truta', 1, 24, 594, 13, 3, 30],
    ['tomate-seco', 'tomate', 2, 21, 1019, 12, 3, 45],
    ['batata-doce-assada', 'batata-doce', 1, 27, 874, 11, 3, 60],
  ] as const)(
    'charges one log and inherits food stars for %s, without changing energy',
    (product, input, units, level, price, energy, q, minutes) => {
      const ready = now + minutes * MINUTE_MS
      const d = farm()
      d.progress.level = level - 1
      addItem(d.inventory, input, units, q)
      addItem(d.inventory, 'lenha', 1)
      expect(bake(d, product, q, now)).toBe(FARM_REFUSAL.locked)
      d.progress.level = level
      expect(bake(d, product, q, now)).toBeNull()
      expect(d.inventory).toEqual([])
      expect(repairsView(d, now).oven).toEqual({ product, startedAt: now, readyAt: ready })
      expect(collectBatch(d, ready - 1)).toBe(FARM_REFUSAL.tooSoon)
      const loaded = cloneDoc(d)
      expect(bake(loaded, product, q, ready)).toBe(FARM_REFUSAL.workBusy)
      expect(collectBatch(loaded, ready)).toBeNull()
      expect(collectBatch(loaded, ready)).toBe(FARM_REFUSAL.locked)
      expect(countOf(loaded.inventory, product, q)).toBe(1)
      const sale = cloneDoc(loaded)
      expect(shipItem(sale, product, 1, q, ready)).toBeNull()
      expect(shippingValue(sale)).toBe(priceAtQuality(price, q))
      loaded.energy.current = 10
      loaded.energy.updatedAt = ready
      expect(eatBaked(loaded, product, q, ready)).toBeNull()
      expect(loaded.inventory).toEqual([])
      expect(loaded.energy.current).toBe(10 + energy)
      expect(loaded.satisfiedUntil).toBe(ready + 4 * HOUR_MS)
    },
  )
  it.each([
    ['tilapia-assada', 'peixe-tilapia', 1, [39, 48, 68, 97]],
    ['postas-de-dourado', 'peixe-dourado', 1, [239, 298, 418, 597]],
    ['file-de-truta', 'peixe-truta', 1, [594, 742, 1039, 1485]],
  ] as const)('pays once for each quality of %s and shares satiety with bread', (dish, fish, units, prices) => {
    for (const [quality, price] of prices.entries()) {
      const doc = farm()
      doc.progress.level = 24
      addItem(doc.inventory, fish, units, quality)
      addItem(doc.inventory, 'lenha', 1)
      expect(bake(doc, dish, quality, now)).toBeNull()
      const ready = doc.oven!.readyAt
      expect(collectBatch(doc, ready)).toBeNull()
      const sale = cloneDoc(doc)
      const balance = sale.wallet.reis
      expect(shipItem(sale, dish, 1, quality, ready)).toBeNull()
      expect(collectShipping(sale, ready + DAY_MS)).toBe(price)
      expect(collectShipping(sale, ready + DAY_MS)).toBe(0)
      expect(sale.wallet.reis).toBe(balance + price)
      addItem(doc.inventory, 'broa-de-milho', 1)
      doc.energy.current = 0
      doc.energy.updatedAt = ready
      expect(eatBaked(doc, dish, quality, ready)).toBeNull()
      expect(doc.lastMeal).toBe(dish)
      expect(eatBaked(doc, 'broa-de-milho', 0, ready)).toBe(FARM_REFUSAL.satisfied)
      expect(countOf(doc.inventory, 'broa-de-milho')).toBe(1)
    }
  })

  it('uses a single tilapia of the chosen quality and leaves other catches untouched', () => {
    const doc = farm()
    addItem(doc.inventory, 'peixe-tilapia', 1)
    addItem(doc.inventory, 'peixe-dourado', 1, 2)
    addItem(doc.inventory, 'lenha', 1)
    const inventory = cloneDoc(doc).inventory
    expect(bake(doc, 'tilapia-assada', 2, now)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(doc.inventory).toEqual(inventory)
    addItem(doc.inventory, 'peixe-tilapia', 1, 2)
    expect(bake(doc, 'tilapia-assada', 2, now)).toBeNull()
    expect(countOf(doc.inventory, 'peixe-tilapia', 2)).toBe(0)
    expect(countOf(doc.inventory, 'peixe-tilapia', 0)).toBe(1)
    expect(countOf(doc.inventory, 'peixe-dourado', 2)).toBe(1)
  })

  it('keeps the original four-hour deadline of a batch saved before individual cooking times', () => {
    const d = farm()
    const readyAt = now + 4 * HOUR_MS
    d.oven = { product: 'broa-de-milho', quality: 1, startedAt: now, readyAt }
    const loaded = cloneDoc(d)
    expect(repairsView(loaded, now).oven?.readyAt).toBe(readyAt)
    expect(collectBatch(loaded, readyAt - 1)).toBe(FARM_REFUSAL.tooSoon)
    expect(collectBatch(loaded, readyAt)).toBeNull()
    expect(countOf(loaded.inventory, 'broa-de-milho', 1)).toBe(1)
  })
  it('keeps milling more profitable per pair of ears than roasting at every quality', () => {
    const corn = OVEN.recipes.find(({ product }) => product === 'milho-assado')!
    const fuel = itemInfo(OVEN.fuel)!.sellPrice
    for (let q = 0; q <= MAX_QUALITY; q++) {
      const raw = priceAtQuality(itemInfo(MONJOLO.input)!.sellPrice, q)
      const milled = priceAtQuality(MONJOLO.price, q) - raw * MONJOLO.units
      const roasted = priceAtQuality(corn.price, q) - raw * corn.units - fuel
      expect(roasted).toBeLessThan(milled)
    }
  })

  it('requires ordinary corn, even when there is enough popcorn in the bag', () => {
    const d = farm()
    addItem(d.inventory, 'milho-pipoca', 2)
    addItem(d.inventory, 'lenha', 1)
    expect(bake(d, 'milho-assado', 0, now)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(countOf(d.inventory, 'lenha')).toBe(1)
    expect(countOf(d.inventory, 'milho-pipoca')).toBe(2)
  })

  it('refuses an incomplete repair, mixed tiers or missing wood atomically, and keeps a ready batch for a full bag', () => {
    const d = farm()
    addItem(d.inventory, 'tomate', 1, 1)
    addItem(d.inventory, 'tomate', 1, 2)
    addItem(d.inventory, 'lenha', 1)
    expect(bake(d, 'tomate-seco', 2, now)).toBe(FARM_REFUSAL.notEnoughItems)
    addItem(d.inventory, 'tomate', 1, 2)
    delete d.repairs.forno
    expect(bake(d, 'tomate-seco', 2, now)).toBe(FARM_REFUSAL.locked)
    d.repairs.forno = 1
    expect(bake(d, 'tomate-seco', 2, now)).toBeNull()
    expect(countOf(d.inventory, 'tomate', 1)).toBe(1)
    const ready = d.oven!.readyAt
    while (d.inventory.length < INVENTORY.bagSlots) addItem(d.inventory, 'pedra', INVENTORY.stackMax)
    expect(collectBatch(d, ready)).toBe(FARM_REFUSAL.bagFull)
    d.inventory.pop()
    expect(collectBatch(d, ready)).toBeNull()
    addItem(d.inventory, 'abobora', 1)
    expect(bake(d, 'doce-de-abobora', 0, ready)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(countOf(d.inventory, 'abobora')).toBe(1)
  })
  it('shares satiety across recipes and reconnects, caps recovery and never eats at full energy', () => {
    const d = farm()
    addItem(d.inventory, 'broa-de-milho', 1)
    addItem(d.inventory, 'tomate-seco', 1, 3)
    d.energy.current = d.energy.max
    expect(eatBaked(d, 'broa-de-milho', 0, now)).toBe(FARM_REFUSAL.fullEnergy)
    expect(d.satisfiedUntil).toBe(0)
    d.energy.current -= 2
    expect(eatBaked(d, 'broa-de-milho', 0, now)).toBeNull()
    expect(d.energy.current).toBe(d.energy.max)
    const loaded = cloneDoc(d)
    const ready = now + 4 * HOUR_MS
    loaded.energy.current = 0
    loaded.energy.updatedAt = ready
    expect(loaded.satisfiedUntil).toBe(ready)
    expect(loaded.lastMeal).toBe('broa-de-milho')
    expect(eatBaked(loaded, 'tomate-seco', 3, ready - 1)).toBe(FARM_REFUSAL.satisfied)
    expect(eatBaked(loaded, 'tomate-seco', 0, ready)).toBe(FARM_REFUSAL.notEnoughItems)
    expect(eatBaked(loaded, 'tomate-seco', 3, ready)).toBeNull()
    expect(loaded.lastMeal).toBe('tomate-seco')
  })
  it('keeps all three commands owner-only and requires proximity for loading and pickup', () => {
    const map = { pieces: [{ piece: 'forno_quebrada', position: { x: 5, y: 5 } }] } as unknown as GameMap
    const product = 'broa-de-milho'
    for (const type of ['assar', 'comerFornada']) {
      for (const quality of [-1, 0.5, 4, undefined, '3'])
        expect(parsePlayerCommand({ type, product, quality })).toBeNull()
      expect(parsePlayerCommand({ type, product: 'fuba', quality: 0 })).toBeNull()
    }
    for (const command of [
      { type: 'assar', product, quality: 1 },
      { type: 'retirarFornada' },
      { type: 'comerFornada', product, quality: 0 },
    ] as const) {
      expect(parsePlayerCommand(command)).toEqual(command)
      expect(isVisitorCommand(command)).toBe(false)
      expect(checkPlace(map, { x: 5, y: 7 }, command)).toBeNull()
      expect(checkPlace(map, { x: 6, y: 15 }, command)).toBe(command.type === 'comerFornada' ? null : 'too-far')
    }
  })
})
