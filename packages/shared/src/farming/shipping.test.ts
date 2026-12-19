import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { orderPay } from '../village/orders'
import { stallUnitPrice } from '../village/stall'
import {
  collectShipping,
  isShippingDue,
  markPayoutSeen,
  unreadPayoutReis,
  shipItem,
  shippingValue,
  unshipItem,
} from './shipping'
import { FARM_REFUSAL } from './plots'

/** 2026-12-06 22:00 in Brasília (01:00 UTC on the 7th). */
const EVENING = Date.UTC(2026, 11, 7, 1)
const HOUR = 3_600_000

function doc() {
  const d = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('homem'),
    farm: { name: 'S', biome: 'rio', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 0, y: 0 },
    now: EVENING,
  })
  addItem(d.inventory, 'milho', 4)
  addItem(d.inventory, 'milho', 1, 3)
  return d
}

describe('shipping box', () => {
  it.each([
    ['peixe-pacu', 1800],
    ['peixe-tucunare', 4300],
    ['peixe-pintado', 2000],
  ] as const)('uses the catalogue price of %s for stored fish, the stall and new orders', (itemId, price) => {
    const d = doc()
    addItem(d.inventory, itemId, 1)
    addItem(d.inventory, itemId, 1, 3)
    expect(stallUnitPrice({ itemId, quality: 0 })).toBe(price / 2)
    expect(orderPay(itemId, 1)).toBe(price * 1.5)
    expect(shipItem(d, itemId, 1, 0, EVENING)).toBeNull()
    expect(shipItem(d, itemId, 1, 3, EVENING)).toBeNull()
    const expected = price + price * 2.5
    expect(shippingValue(d)).toBe(expected)
    expect(collectShipping(d, EVENING + 3 * HOUR)).toBe(expected)
    expect(d.wallet.reis).toBe(50 + expected)
  })

  it('ships and takes back exact whole quantities without touching the other quality', () => {
    const d = doc()
    expect(shipItem(d, 'milho', 3, 0, EVENING)).toBeNull()
    for (const qty of [1.5, NaN]) {
      expect(shipItem(d, 'milho', qty, 0, EVENING)).toBe(FARM_REFUSAL.notEnoughItems)
      expect(unshipItem(d, 'milho', qty, 0, EVENING)).toBe(FARM_REFUSAL.notEnoughItems)
    }
    expect(unshipItem(d, 'milho', 1, 0, EVENING)).toBeNull()
    expect(countOf(d.inventory, 'milho')).toBe(2)
    expect(countOf(d.inventory, 'milho', 3)).toBe(1)
    expect(shippingValue(d)).toBe(600)
  })

  it('pays at the next Brasília midnight, not before', () => {
    const d = doc()
    expect(shipItem(d, 'milho', 4, 0, EVENING)).toBeNull()
    expect(shipItem(d, 'milho', 1, 3, EVENING)).toBeNull()
    expect(shippingValue(d)).toBe(4 * 300 + 750)
    expect(isShippingDue(d, EVENING + HOUR)).toBe(false)
    expect(collectShipping(d, EVENING + HOUR)).toBe(0)
    expect(d.wallet.reis).toBe(50)
    // 00:30 the next day.
    expect(isShippingDue(d, EVENING + 2.5 * HOUR)).toBe(true)
    expect(collectShipping(d, EVENING + 2.5 * HOUR)).toBe(1950)
    expect(d.wallet.reis).toBe(2000)
    expect(d.shipping.items).toEqual([])
    expect(isShippingDue(d, EVENING + 2.5 * HOUR)).toBe(false)
    // Danilo's note keeps what he took until the player has been told.
    expect(d.shipping.lastPayout).toMatchObject({
      reis: 1950,
      seen: false,
      items: [
        { itemId: 'milho', quality: 0, qty: 4 },
        { itemId: 'milho', quality: 3, qty: 1 },
      ],
    })
    expect(unreadPayoutReis(d)).toBe(1950)
    markPayoutSeen(d)
    expect(d.shipping.lastPayout?.seen).toBe(true)
    expect(unreadPayoutReis(d)).toBe(0)
  })

  it('collects what was waiting before taking new items for the next night', () => {
    const d = doc()
    shipItem(d, 'milho', 1, 0, EVENING)
    shipItem(d, 'milho', 1, 0, EVENING + 3 * HOUR)
    expect(d.wallet.reis).toBe(350)
    expect(d.shipping.items).toEqual([{ itemId: 'milho', quality: 0, qty: 1 }])
  })

  it('takes only what the bag holds, and only sellable items', () => {
    const d = doc()
    expect(shipItem(d, 'milho', 9, 0, EVENING)).toBe(FARM_REFUSAL.notEnoughItems)
    addItem(d.inventory, 'semente-milho', 1)
    expect(shipItem(d, 'semente-milho', 1, 0, EVENING)).toBe(FARM_REFUSAL.notSellable)
  })

  it('gives units back before midnight, and nothing it does not hold', () => {
    const d = doc()
    shipItem(d, 'milho', 4, 0, EVENING)
    expect(unshipItem(d, 'milho', 4, 0, EVENING + HOUR)).toBeNull()
    expect(countOf(d.inventory, 'milho')).toBe(4)
    expect(d.shipping.items).toEqual([])
    expect(unshipItem(d, 'milho', 1, 0, EVENING + HOUR)).toBe(FARM_REFUSAL.notEnoughItems)
  })

  it('keeps the stack in the box when the Bolsa has no room for it (#410)', () => {
    const d = doc()
    shipItem(d, 'milho', 4, 0, EVENING)
    fillBag(d)
    expect(unshipItem(d, 'milho', 4, 0, EVENING + HOUR)).toBe(FARM_REFUSAL.bagFull)
    expect(countOf(d.shipping.items, 'milho')).toBe(4)
  })
})
