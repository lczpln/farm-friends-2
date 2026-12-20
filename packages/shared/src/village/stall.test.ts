import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { INVENTORY } from '../constants/inventory'
import { FARM_REFUSAL } from '../farming/plots'
import { addItem, countOf } from '../inventory/inventory'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { buyHen, buySeedAtStall, isStallOpenAt, sellAtStall, stallQuote, stallUnitPrice } from './stall'

/** Epoch ms for a Brasília hour/minute on 2026-12-12 (UTC-3). */
const brazilAt = (hour: number, minute = 0) => Date.UTC(2026, 11, 12, hour + 3, minute)

function doc(reis = 100) {
  const d = createPlayerDoc({
    id: 'p1',
    look: defaultStarterLook('homem'),
    farm: { name: 'Sítio', biome: 'mata', world: { x: 0, y: 0 } },
    spawn: { mapId: 'village', x: 10, y: 10 },
    now: brazilAt(10),
  })
  d.wallet.reis = reis
  return d
}

describe("Tia Lurdinha's stall", () => {
  it('pays half of Danilo price per unit, rounded half up, so qty x unit always adds up', () => {
    // A radish is worth 2 to Danilo -> 1 at the stall; 3 of them -> 3.
    expect(stallUnitPrice({ itemId: 'rabanete', quality: 0 })).toBe(1)
    expect(stallQuote([{ itemId: 'rabanete', qty: 3, quality: 0 }])).toBe(3)
    // A quality-3 radish (Danilo 2 * 2.5 = 5) -> 2.5 rounds half up to 3, per unit.
    expect(stallUnitPrice({ itemId: 'rabanete', quality: 3 })).toBe(3)
    expect(
      stallQuote([
        { itemId: 'rabanete', qty: 1, quality: 3 },
        { itemId: 'rabanete', qty: 1, quality: 3 },
      ]),
    ).toBe(6)
    // 120 Batata-doce ★★★ (Danilo 1.725 each) -> 863 each -> 103.560, the receipt "120 X 863".
    expect(stallUnitPrice({ itemId: 'batata-doce', quality: 3 })).toBe(863)
    expect(stallQuote([{ itemId: 'batata-doce', qty: 120, quality: 3 }])).toBe(120 * 863)
    // Unchanged by the per-unit rule: Lenha 4 -> 2.
    expect(stallUnitPrice({ itemId: 'lenha', quality: 0 })).toBe(2)
  })

  it('is open 05:00 to 19:00 Brasília and refuses stall-closed outside those hours or away from post', () => {
    expect(isStallOpenAt(brazilAt(4, 59))).toBe(false)
    expect(isStallOpenAt(brazilAt(5, 0))).toBe(true)
    expect(isStallOpenAt(brazilAt(18, 59))).toBe(true)
    expect(isStallOpenAt(brazilAt(19, 0))).toBe(false)

    const d = doc(50)
    addItem(d.inventory, 'rabanete', 3)
    expect(sellAtStall(d, [{ itemId: 'rabanete', qty: 3, quality: 0 }], brazilAt(20))).toEqual({
      reis: 0,
      refusal: FARM_REFUSAL.stallClosed,
    })
    expect(sellAtStall(d, [{ itemId: 'rabanete', qty: 3, quality: 0 }], brazilAt(10), false)).toEqual({
      reis: 0,
      refusal: FARM_REFUSAL.stallClosed,
    })
    expect(countOf(d.inventory, 'rabanete')).toBe(3)
    expect(d.wallet.reis).toBe(50)
  })

  it('sells a stack by day and refuses unsellable or missing items without mutating the doc', () => {
    const d = doc(50)
    addItem(d.inventory, 'rabanete', 3)
    addItem(d.inventory, 'semente-rabanete', 2)

    expect(sellAtStall(d, [{ itemId: 'semente-rabanete', qty: 1, quality: 0 }], brazilAt(10))).toEqual({
      reis: 0,
      refusal: FARM_REFUSAL.notSellable,
    })
    expect(sellAtStall(d, [{ itemId: 'rabanete', qty: 4, quality: 0 }], brazilAt(10))).toEqual({
      reis: 0,
      refusal: FARM_REFUSAL.notEnoughItems,
    })

    expect(sellAtStall(d, [{ itemId: 'rabanete', qty: 3, quality: 0 }], brazilAt(10))).toEqual({
      reis: 3,
      refusal: null,
    })
    expect(countOf(d.inventory, 'rabanete')).toBe(0)
    expect(d.wallet.reis).toBe(53)
  })

  it('sells only the chosen units and buys a batch without accepting fractional or invalid quantities', () => {
    const d = doc(100)
    const now = brazilAt(10)
    addItem(d.inventory, 'rabanete', 5, 3)
    const stack = { itemId: 'rabanete', quality: 3, qty: 2 }
    for (const qty of [0, -1, 1.5, NaN, Infinity]) {
      expect(sellAtStall(d, [{ ...stack, qty }], now).refusal).toBe(FARM_REFUSAL.notEnoughItems)
      expect(buySeedAtStall(d, 'semente-rabanete', qty, now)).toBe(FARM_REFUSAL.noSeed)
    }
    expect(sellAtStall(d, [stack], now)).toEqual({ reis: 6, refusal: null })
    expect(countOf(d.inventory, 'rabanete', 3)).toBe(3)
    expect(d.wallet.reis).toBe(106)
    expect(buySeedAtStall(d, 'semente-rabanete', 3, now)).toBeNull()
    expect(countOf(d.inventory, 'semente-rabanete')).toBe(3)
  })

  it('buys seeds by day and refuses at night, away from post, or without enough réis', () => {
    const d = doc(10)
    expect(buySeedAtStall(d, 'semente-rabanete', 1, brazilAt(21))).toBe(FARM_REFUSAL.stallClosed)
    expect(buySeedAtStall(d, 'semente-rabanete', 1, brazilAt(10), false)).toBe(FARM_REFUSAL.stallClosed)
    expect(buySeedAtStall(d, 'semente-rabanete', 1, brazilAt(10))).toBeNull()
    expect(countOf(d.inventory, 'semente-rabanete')).toBe(1)
    expect(d.wallet.reis).toBeLessThan(10)

    d.wallet.reis = 0
    expect(buySeedAtStall(d, 'semente-rabanete', 1, brazilAt(10))).toBe(FARM_REFUSAL.notEnoughMoney)
  })
})

describe('animal stalls', () => {
  it('buys one hen directly into an empty nest and feeder', () => {
    const d = doc(3000)
    d.progress.level = 22
    d.coop.size = 4
    addItem(d.inventory, 'milho', INVENTORY.stackMax * (INVENTORY.bagSlots - d.inventory.length))
    const bag = d.inventory.map((stack) => ({ ...stack }))
    expect(buySeedAtStall(d, 'racao', 1, brazilAt(5))).toBe(FARM_REFUSAL.bagFull)
    expect(buyHen(d, brazilAt(5), true)).toBeNull()
    expect(d.wallet.reis).toBe(0)
    expect(d.inventory).toEqual(bag)
    expect(d.coop.hens).toEqual([{ id: 0, slot: 0, nest: null, streak: 0 }])
  })
  it('requires a coop, a free slot, enough money and an open stall in reach', () => {
    const d = doc(12000)
    expect(buyHen(d, brazilAt(12), true)).toBe(FARM_REFUSAL.locked)
    d.progress.level = 22
    expect(buyHen(d, brazilAt(12), true)).toBe('no-coop')
    d.coop.size = 4
    expect(buyHen(d, brazilAt(12), false)).toBe(FARM_REFUSAL.stallClosed)
    expect(buyHen(d, brazilAt(19), true)).toBe(FARM_REFUSAL.stallClosed)
    expect(d.wallet.reis).toBe(12000)
    for (let i = 0; i < 4; i++) expect(buyHen(d, brazilAt(12), true)).toBeNull()
    expect(buyHen(d, brazilAt(12), true)).toBe('coop-full')
    d.coop.size = 8
    expect(buyHen(d, brazilAt(12), true)).toBe(FARM_REFUSAL.notEnoughMoney)
    expect(d.coop.hens.map((h) => h.id)).toEqual([0, 1, 2, 3])
    expect(d.wallet.reis).toBe(0)
  })
  it('sells feed in whole portions for 150 reis at the daytime stall', () => {
    const d = doc(300)
    expect(buySeedAtStall(d, 'racao', -1, brazilAt(10))).toBe(FARM_REFUSAL.noFeed)
    expect(buySeedAtStall(d, 'racao', 2, brazilAt(19))).toBe(FARM_REFUSAL.stallClosed)
    expect(buySeedAtStall(d, 'racao', 2, brazilAt(10))).toBeNull()
    expect(buySeedAtStall(d, 'racao', 1, brazilAt(10))).toBe(FARM_REFUSAL.notEnoughMoney)
    expect(countOf(d.inventory, 'racao')).toBe(2)
    expect(d.wallet.reis).toBe(0)
  })
})
