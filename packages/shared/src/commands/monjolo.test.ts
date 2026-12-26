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
  repairsView,
  shipItem,
  shippingValue,
  stallUnitPrice,
  type GameMap,
} from '../index'
import { grindCorn, collectFlour } from './monjolo'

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
  doc.progress.level = 13
  doc.repairs.monjolo = 1
  return doc
}
describe('monjolo (#269)', () => {
  it('requires a repaired mill, level 13 and two regular corn of the same tier', () => {
    const d = farm()
    addItem(d.inventory, 'milho', 1)
    addItem(d.inventory, 'milho', 1, 1)
    addItem(d.inventory, 'milho-pipoca', 2)
    expect(grindCorn(d, 0, now)).toBe(FARM_REFUSAL.notEnoughItems)
    addItem(d.inventory, 'milho', 1)
    d.progress.level = 12
    expect(grindCorn(d, 0, now)).toBe(FARM_REFUSAL.locked)
    d.progress.level = 13
    delete d.repairs.monjolo
    expect(grindCorn(d, 0, now)).toBe(FARM_REFUSAL.locked)
    expect(countOf(d.inventory, 'milho')).toBe(2)
  })
  it.each([0, 1, 2, 3])('keeps tier %i through offline time, a full bag, shipping and the fair', (quality) => {
    const d = farm()
    addItem(d.inventory, 'milho', 4, quality)
    expect(grindCorn(d, quality, now)).toBeNull()
    expect(d.mill).toEqual({ startedAt: now, readyAt: ready, quality })
    expect(repairsView(d, now).mill).toEqual({ startedAt: now, readyAt: ready })
    expect(collectFlour(d, ready - 1)).toBe(FARM_REFUSAL.tooSoon)
    const loaded = cloneDoc(d)
    expect(grindCorn(loaded, quality, ready)).toBe(FARM_REFUSAL.workBusy)
    expect(countOf(loaded.inventory, 'milho', quality)).toBe(2)
    while (loaded.inventory.length < INVENTORY.bagSlots) addItem(loaded.inventory, 'pedra', INVENTORY.stackMax)
    expect(collectFlour(loaded, ready)).toBe(FARM_REFUSAL.bagFull)
    loaded.inventory.pop()
    expect(collectFlour(loaded, ready)).toBeNull()
    expect(collectFlour(loaded, ready)).toBe(FARM_REFUSAL.locked)
    expect(countOf(loaded.inventory, 'fuba', quality)).toBe(1)
    expect(stallUnitPrice({ itemId: 'fuba', quality })).toBe([390, 488, 683, 975][quality])
    expect(shipItem(loaded, 'fuba', 1, quality, ready)).toBeNull()
    expect(shippingValue(loaded)).toBe([780, 975, 1365, 1950][quality])
    expect(grindCorn(loaded, quality, ready)).toBeNull()
  })
  it('accepts only valid tiers, and only owners within reach', () => {
    for (const quality of [-1, 0.5, 4, '1', undefined])
      expect(parsePlayerCommand({ type: 'moerMilho', quality })).toBeNull()
    const map = { pieces: [{ piece: 'monjolo_quebrada', position: { x: 5, y: 5 } }] } as unknown as GameMap
    for (const command of [{ type: 'moerMilho', quality: 1 }, { type: 'pegarFuba' }] as const) {
      expect(parsePlayerCommand(command)).toEqual(command)
      expect(isVisitorCommand(command)).toBe(false)
      expect(checkPlace(map, { x: 5, y: 7 }, command)).toBeNull()
      expect(checkPlace(map, { x: 5, y: 15 }, command)).toBe('too-far')
    }
  })
})
