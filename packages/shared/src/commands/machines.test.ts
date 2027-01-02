import { cloneDoc } from '../player/PlayerDoc'
import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { HOUR_MS } from '../constants/time'
import { WORKBENCH_FRAME } from '../constants/machines'
import { FARM_REFUSAL } from '../farming/plots'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { INVENTORY } from '../constants/inventory'
import { itemInfo, isSellableItem } from '../items/catalogue'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { FORGE_REFUSAL } from '../village/forge'
import { parseRepairsView, repairsView } from '../repairs/repairPieces'
import { buyRecipe, craftMachine, collectMachine } from './machines'

const now = Date.UTC(2026, 11, 10, 8)
function player() {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now,
  })
  doc.layout.placed.push({
    map: 'farm',
    frame: WORKBENCH_FRAME,
    id: doc.layout.nextPlacedId++,
    position: { x: 4, y: 8 },
  })
  return doc
}
describe.each([
  { machine: 'moedor' as const, nivel: 22, price: 8000, hours: 2, wood: 20, stone: 10, bar: 'barra-cobre', bars: 2 },
  {
    machine: 'maioneseira' as const,
    nivel: 26,
    price: 20000,
    hours: 4,
    wood: 30,
    stone: 15,
    bar: 'barra-cobre',
    bars: 3,
  },
  { machine: 'prensa' as const, nivel: 30, price: 30000, hours: 6, wood: 40, stone: 20, bar: 'barra-prata', bars: 4 },
])('$machine (#244)', ({ machine, nivel, price, hours, wood, stone, bar, bars }) => {
  it('sells a permanent recipe once at the daytime forge, enforcing level and price', () => {
    const d = player()
    d.progress.level = nivel - 1
    d.wallet.reis = price
    expect(buyRecipe(d, machine, now, true)).toBe(FORGE_REFUSAL.level)
    d.progress.level++
    expect(buyRecipe(d, machine, now - 1, true)).toBe(FORGE_REFUSAL.closed)
    expect(buyRecipe(d, machine, now + 14 * HOUR_MS, true)).toBe(FORGE_REFUSAL.closed)
    expect(buyRecipe(d, machine, now, false)).toBe(FORGE_REFUSAL.closed)
    expect(d.wallet.reis).toBe(price)
    d.wallet.reis--
    expect(buyRecipe(d, machine, now, true)).toBe(FORGE_REFUSAL.notEnoughReis)
    expect(d.recipes).toEqual([])
    d.wallet.reis = price * 2
    expect(buyRecipe(d, machine, now, true)).toBeNull()
    expect(buyRecipe(d, machine, now, true)).toBe(FORGE_REFUSAL.maxed)
    expect(d.wallet.reis).toBe(price)
    expect(d.recipes).toEqual([machine])
  })
  it('charges exactly once, runs across night and retains the result while full', () => {
    const d = player()
    const start = now + 13 * HOUR_MS
    addItem(d.inventory, 'lenha', wood * 2)
    addItem(d.inventory, 'pedra', stone * 2)
    addItem(d.inventory, bar, bars - 1)
    expect(craftMachine(d, machine, start)).toBe(FARM_REFUSAL.locked)
    d.recipes.push(machine)
    expect(craftMachine(d, machine, start)).toBe(FARM_REFUSAL.notEnoughItems)
    addItem(d.inventory, bar, bars + 1)
    expect(craftMachine(d, machine, start)).toBeNull()
    expect(craftMachine(d, machine, start)).toBe(FARM_REFUSAL.workBusy)
    expect(countOf(d.inventory, 'lenha')).toBe(wood)
    expect(countOf(d.inventory, 'pedra')).toBe(stone)
    expect(countOf(d.inventory, bar)).toBe(bars)
    const ready = start + hours * HOUR_MS
    expect(collectMachine(d, ready - 1)).toBe(FARM_REFUSAL.tooSoon)
    const reloaded = cloneDoc(d)
    expect(collectMachine(reloaded, ready)).toBeNull()
    expect(countOf(reloaded.inventory, machine)).toBe(1)
    while (d.inventory.length < INVENTORY.bagSlots) {
      addItem(d.inventory, 'extra-' + d.inventory.length, 1)
    }
    expect(collectMachine(d, ready)).toBe(FARM_REFUSAL.bagFull)
    expect(craftMachine(d, machine, ready)).toBe(FARM_REFUSAL.workBusy)
    removeItem(d.inventory, 'extra-' + (INVENTORY.bagSlots - 1), 1)
    expect(collectMachine(d, ready + 1)).toBeNull()
    expect(collectMachine(d, ready + 1)).toBe(FARM_REFUSAL.locked)
    expect(countOf(d.inventory, machine)).toBe(1)
    expect(itemInfo(machine)?.kind).toBe('machine')
    expect(isSellableItem(machine)).toBe(false)
    expect(craftMachine(d, machine, ready + 1)).toBeNull()
  })
})

it('tells a visitor when the work on the bench started and ends, never what it is, and nothing once the bench is stored', () => {
  const d = player()
  const times = { startedAt: now, readyAt: now + HOUR_MS }
  d.bench = { machine: 'moedor', ...times }
  expect(parseRepairsView(JSON.stringify(repairsView(d, now))).bench).toEqual(times)
  d.layout.placed = []
  expect(repairsView(d, now).bench).toBeUndefined()
})
