import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { FORGE_REFUSAL } from './forge'
import { deliverSmelts, readSmelted, SMELT_REFUSAL, smeltOre, smeltsWaiting } from './smelt'

/** Epoch ms for a Brasília hour on 2026-12-12 (UTC-3); hours past 24 run into the next days. */
const brazilAt = (hour: number) => Date.UTC(2026, 11, 12, hour + 3)
const DAY = brazilAt(10)
const AT_ANVIL = { kind: 'anvil', atPost: true } as const
const AT_BOARD = { kind: 'board', atBoard: true } as const

function doc() {
  return createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'village', x: 10, y: 10 },
    now: DAY,
  })
}

describe("smelting at Dona Cida's forge (#173)", () => {
  it('takes 2 ores of one metal per bar at once and leaves the odd one in the Bolsa', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 7)
    expect(smeltOre(d, 'minerio-cobre', 3, DAY, AT_ANVIL)).toBeNull()
    expect(countOf(d.inventory, 'minerio-cobre')).toBe(1)
    expect(countOf(d.inventory, 'barra-cobre')).toBe(0)
    expect(smeltsWaiting(d)).toEqual([{ itemId: 'barra-cobre', quality: 0, qty: 3 }])
    expect(smeltOre(d, 'minerio-cobre', 1, DAY, AT_ANVIL)).toBe(SMELT_REFUSAL.notEnoughOre)
  })

  it('accepts part of the available batch and refuses fractional and stale quantities', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 7)
    expect(smeltOre(d, 'minerio-cobre', 2, DAY, AT_ANVIL)).toBeNull()
    for (const n of [1.5, 2, NaN])
      expect(smeltOre(d, 'minerio-cobre', n, DAY, AT_ANVIL)).toBe(SMELT_REFUSAL.notEnoughOre)
    expect(countOf(d.inventory, 'minerio-cobre')).toBe(3)
    expect(smeltsWaiting(d)).toEqual([{ itemId: 'barra-cobre', quality: 0, qty: 2 }])
  })

  it('smelts each metal into its own bar', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-prata', 2)
    addItem(d.inventory, 'minerio-ouro', 4)
    expect(smeltOre(d, 'minerio-prata', 1, DAY, AT_ANVIL)).toBeNull()
    expect(smeltOre(d, 'minerio-ouro', 2, DAY, AT_ANVIL)).toBeNull()
    expect(smeltsWaiting(d)).toEqual([
      { itemId: 'barra-prata', quality: 0, qty: 1 },
      { itemId: 'barra-ouro', quality: 0, qty: 2 },
    ])
  })

  it('refuses what is not ore, zero bars, and the anvil at night or away from Dona Cida', () => {
    const d = doc()
    addItem(d.inventory, 'pedra', 10)
    addItem(d.inventory, 'minerio-cobre', 4)
    expect(smeltOre(d, 'pedra', 1, DAY, AT_ANVIL)).toBe(SMELT_REFUSAL.notOre)
    expect(smeltOre(d, 'minerio-cobre', 0, DAY, AT_ANVIL)).toBe(SMELT_REFUSAL.notEnoughOre)
    expect(smeltOre(d, 'minerio-cobre', 1, brazilAt(21), AT_ANVIL)).toBe(FORGE_REFUSAL.closed)
    expect(smeltOre(d, 'minerio-cobre', 1, DAY, { kind: 'anvil', atPost: false })).toBe(FORGE_REFUSAL.closed)
    expect(countOf(d.inventory, 'minerio-cobre')).toBe(4)
  })

  it('takes ore on the board at night, only standing by it', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 2)
    expect(smeltOre(d, 'minerio-cobre', 1, brazilAt(23), { kind: 'board', atBoard: false })).toBe(
      FORGE_REFUSAL.farFromBoard,
    )
    expect(smeltOre(d, 'minerio-cobre', 1, brazilAt(23), AT_BOARD)).toBeNull()
  })

  it('keeps the bars at the forge while the Bolsa has no room, and gives them once it has (#410)', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 6)
    smeltOre(d, 'minerio-cobre', 3, DAY, AT_ANVIL)
    fillBag(d)
    expect(deliverSmelts(d, brazilAt(24 + 6))).toEqual([])
    expect(smeltsWaiting(d)).toEqual([{ itemId: 'barra-cobre', quality: 0, qty: 3 }])
    d.inventory.pop()
    expect(deliverSmelts(d, brazilAt(24 + 7))).toEqual([{ itemId: 'barra-cobre', quality: 0, qty: 3 }])
  })

  it('puts the bars in the Bolsa at the next 05:00 Brasília, not at midnight', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 6)
    smeltOre(d, 'minerio-cobre', 3, DAY, AT_ANVIL)
    expect(deliverSmelts(d, brazilAt(18))).toEqual([])
    expect(deliverSmelts(d, brazilAt(24 + 4))).toEqual([])
    expect(countOf(d.inventory, 'barra-cobre')).toBe(0)
    expect(deliverSmelts(d, brazilAt(24 + 5))).toEqual([{ itemId: 'barra-cobre', quality: 0, qty: 3 }])
    expect(countOf(d.inventory, 'barra-cobre')).toBe(3)
    expect(d.forge.smelts).toEqual([])
    expect(d.forge.smelted).toEqual([{ itemId: 'barra-cobre', quality: 0, qty: 3 }])
    readSmelted(d)
    expect(d.forge.smelted).toEqual([])
  })

  it('a night order before 05:00 comes that same morning', () => {
    const d = doc()
    addItem(d.inventory, 'minerio-cobre', 2)
    smeltOre(d, 'minerio-cobre', 1, brazilAt(24 + 2), AT_BOARD)
    expect(deliverSmelts(d, brazilAt(24 + 5))).toHaveLength(1)
  })
})
