import { describe, expect, it } from 'vitest'
import {
  addItem,
  checkPlace,
  cloneDoc,
  countOf,
  createPlayerDoc,
  defaultStarterLook,
  FARM_REFUSAL,
  HOUR_MS,
  INVENTORY,
  isVisitorCommand,
  parsePlayerCommand,
  priceAtQuality,
  repairsView,
  shipItem,
  shippingValue,
  type GameMap,
} from '../index'
import { bake, collectBatch, eatBaked } from './oven'

const now = Date.UTC(2026, 11, 25, 22)
const ready = now + 4 * HOUR_MS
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
  it.each([
    ['broa-de-milho', 'fuba', 1, 16, 1000, 10, 0],
    ['doce-de-abobora', 'abobora', 1, 16, 1100, 12, 1],
    ['batata-assada', 'batata', 2, 18, 960, 9, 2],
    ['tomate-seco', 'tomate', 2, 21, 1100, 12, 3],
  ] as const)(
    'charges one log and inherits food stars for %s, without changing energy',
    (product, input, units, level, price, energy, q) => {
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
    },
  )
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
