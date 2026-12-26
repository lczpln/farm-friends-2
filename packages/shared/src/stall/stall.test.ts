import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account/characterLook'
import { STALL } from '../constants/stall'
import { INVENTORY } from '../constants/inventory'
import { DAY_MS } from '../constants/time'
import { rodItemId, rodOf } from '../fishing/catalogue'
import { ownsRod } from '../fishing/gear'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { itemInfo } from '../items/catalogue'
import type { PlayerDoc } from '../player/PlayerDoc'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { dayIncomeAt } from '../progress/dayIncome'
import { priceAtQuality } from '../quality/quality'
import {
  buyFromStall,
  canGoOnStall,
  collectSlot,
  collectStall,
  isStallOpen,
  putOnStall,
  readStallSales,
  STALL_REFUSAL,
  stallBuysLeft,
  stallEarnings,
  stallPriceBand,
  stallProfitLeft,
  withdrawFromStall,
  type StallOrder,
} from './stall'

const NOW = Date.UTC(2026, 11, 26, 15)
const TOMATO = { itemId: 'tomate', quality: 2 }
const DANILO = priceAtQuality(itemInfo('tomate')!.sellPrice, 2)
const RICH = 10_000_000

function player(id: string): PlayerDoc {
  const doc = createPlayerDoc({
    id,
    look: defaultStarterLook('mulher'),
    farm: { name: `Sítio ${id}`, biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW - 10 * DAY_MS,
  })
  doc.inventory = []
  doc.wallet.reis = RICH
  return doc
}

/** A seller with tomatoes on the first slot, at Danilo's price unless told otherwise. */
function seller(qty: number, price = DANILO, id = 'zeca'): PlayerDoc {
  const doc = player(id)
  addItem(doc.inventory, TOMATO.itemId, qty, TOMATO.quality)
  expect(putOnStall(doc, { ...TOMATO, qty, price })).toBeNull()
  return doc
}

const order = (qty: number, price = DANILO, slot = 0): StallOrder => ({ slot, ...TOMATO, qty, price })
const buy = (from: PlayerDoc, by: PlayerDoc, what: StallOrder, now = NOW, away = false) =>
  buyFromStall(from, by, what, 'Bia', away, now)

describe('putting items on the stall (#756)', () => {
  it('moves the units from the Bolsa to a free slot and opens the stall', () => {
    const doc = player('zeca')
    addItem(doc.inventory, TOMATO.itemId, 7, TOMATO.quality)
    expect(isStallOpen(doc)).toBe(false)
    expect(putOnStall(doc, { ...TOMATO, qty: 5, price: DANILO })).toBeNull()
    expect(countOf(doc.inventory, TOMATO.itemId, TOMATO.quality)).toBe(2)
    expect(doc.stall.slots[0]).toEqual({ ...TOMATO, qty: 5, price: DANILO, sold: 0 })
    expect(isStallOpen(doc)).toBe(true)
  })

  it("takes a price from 1x to 2x of Danilo's with the stars, in whole réis", () => {
    const doc = player('zeca')
    addItem(doc.inventory, TOMATO.itemId, 5, TOMATO.quality)
    expect(stallPriceBand(TOMATO.itemId, TOMATO.quality)).toEqual({ min: DANILO, max: DANILO * 2 })
    for (const price of [DANILO - 1, DANILO * 2 + 1, DANILO + 0.5, Number.NaN]) {
      expect(putOnStall(doc, { ...TOMATO, qty: 1, price })).toBe(STALL_REFUSAL.badPrice)
    }
    expect(putOnStall(doc, { ...TOMATO, qty: 1, price: DANILO * 2 })).toBeNull()
  })

  it('refuses more than the Bolsa holds and a fifth item, taking nothing', () => {
    const doc = player('zeca')
    addItem(doc.inventory, TOMATO.itemId, 9, TOMATO.quality)
    for (const qty of [10, 0, 1.5]) {
      expect(putOnStall(doc, { ...TOMATO, qty, price: DANILO })).toBe(STALL_REFUSAL.notEnoughItems)
    }
    for (let slot = 0; slot < STALL.slots; slot++) {
      expect(putOnStall(doc, { ...TOMATO, qty: 1, price: DANILO })).toBeNull()
    }
    expect(putOnStall(doc, { ...TOMATO, qty: 1, price: DANILO })).toBe(STALL_REFUSAL.full)
    expect(countOf(doc.inventory, TOMATO.itemId, TOMATO.quality)).toBe(9 - STALL.slots)
  })

  it('never takes the bamboo rod, the rod in use or an item with no price', () => {
    const doc = player('zeca')
    const bronze = rodItemId(rodOf('bronze'))
    expect(canGoOnStall(doc, rodItemId(rodOf('bambu')))).toBe(false)
    expect(canGoOnStall(doc, 'racao')).toBe(false)
    expect(canGoOnStall(doc, bronze)).toBe(true)
    doc.tools.tiers.vara = 1
    expect(canGoOnStall(doc, bronze)).toBe(false)
  })
})

describe('buying at a stall', () => {
  it('moves the item and the réis, which wait on the slot instead of going to the owner', () => {
    const zeca = seller(6, DANILO + 5)
    const bia = player('bia')
    expect(buy(zeca, bia, order(2, DANILO + 5))).toBeNull()
    expect(countOf(bia.inventory, TOMATO.itemId, TOMATO.quality)).toBe(2)
    expect(bia.wallet.reis).toBe(RICH - 2 * (DANILO + 5))
    expect(zeca.wallet.reis).toBe(RICH)
    expect(zeca.stall.slots[0]).toMatchObject({ qty: 4, sold: 2 })
    expect(stallEarnings(zeca)).toBe(2 * (DANILO + 5))
  })

  it('refuses a slot that no longer holds what the buyer saw, and the own stall', () => {
    const zeca = seller(3)
    const bia = player('bia')
    expect(buy(zeca, bia, order(1, DANILO + 1))).toBe(STALL_REFUSAL.gone)
    expect(buy(zeca, bia, { ...order(1), quality: 3 })).toBe(STALL_REFUSAL.gone)
    expect(buy(zeca, bia, order(1, DANILO, 1))).toBe(STALL_REFUSAL.gone)
    expect(buy(zeca, bia, order(4))).toBe(STALL_REFUSAL.gone)
    expect(buy(zeca, zeca, order(1))).toBe(STALL_REFUSAL.ownStall)
    expect(buy(zeca, bia, order(-1))).toBe(STALL_REFUSAL.notEnoughItems)
    expect(withdrawFromStall(zeca, 0, 3)).toBe(0)
    expect(buy(zeca, bia, order(1))).toBe(STALL_REFUSAL.gone)
    expect(bia.wallet.reis).toBe(RICH)
  })

  it('refuses a buyer with too little money or a full Bolsa, changing neither side', () => {
    const zeca = seller(3)
    const poor = player('bia')
    poor.wallet.reis = DANILO * 2 - 1
    expect(buy(zeca, poor, order(2))).toBe(STALL_REFUSAL.notEnoughMoney)
    const full = player('ana')
    fillBag(full)
    expect(buy(zeca, full, order(1))).toBe(STALL_REFUSAL.bagFull)
    expect(zeca.stall.slots[0]).toMatchObject({ qty: 3, sold: 0 })
  })

  it('caps a buyer at 10 units a stall and 20 in all per Brasília day', () => {
    const bia = player('bia')
    const stalls = ['zeca', 'ana', 'rui'].map((id) => seller(30, DANILO, id))
    const [zeca, ana, rui] = stalls as [PlayerDoc, PlayerDoc, PlayerDoc]
    expect(buy(zeca, bia, order(STALL.perBuyerStallDay))).toBeNull()
    expect(buy(zeca, bia, order(1))).toBe(STALL_REFUSAL.buyerStallLimit)
    expect(buy(ana, bia, order(STALL.perBuyerDay - STALL.perBuyerStallDay))).toBeNull()
    expect(buy(rui, bia, order(1))).toBe(STALL_REFUSAL.buyerDayLimit)
    expect(stallBuysLeft(bia, rui.farm.name, NOW)).toBe(0)
    expect(stallBuysLeft(bia, zeca.farm.name, NOW + DAY_MS)).toBe(STALL.perBuyerStallDay)
    expect(buy(zeca, bia, order(1), NOW + DAY_MS)).toBeNull()
    expect(Object.keys(bia.stall.boughtFrom)).toEqual([zeca.farm.name])
  })

  it("caps what a seller earns over Danilo's prices in a day; a sale at his price always goes", () => {
    const zeca = seller(10, DANILO * 2)
    zeca.progress.level = 10
    addItem(zeca.inventory, TOMATO.itemId, 5, TOMATO.quality)
    putOnStall(zeca, { ...TOMATO, qty: 5, price: DANILO })
    const limit = Math.floor(dayIncomeAt(zeca.progress.level) * STALL.profitDayShare)
    expect(stallProfitLeft(zeca, NOW)).toBe(limit)
    const bia = player('bia')
    let sold = 0
    while (DANILO * (sold + 1) <= limit && sold < 9) {
      expect(buy(zeca, bia, order(1, DANILO * 2))).toBeNull()
      sold++
    }
    expect(sold).toBeGreaterThan(0)
    expect(sold).toBeLessThan(9)
    expect(buy(zeca, bia, order(1, DANILO * 2))).toBe(STALL_REFUSAL.sellerLimit)
    expect(buy(zeca, bia, order(1, DANILO, 1))).toBeNull()
    expect(buy(zeca, bia, order(1, DANILO * 2), NOW + DAY_MS)).toBeNull()
  })

  it('refuses a rod the buyer already owns; one on the own stall still counts as owned', () => {
    const bronze = rodItemId(rodOf('bronze'))
    const price = stallPriceBand(bronze, 0).min
    const zeca = player('zeca')
    addItem(zeca.inventory, bronze, 1)
    putOnStall(zeca, { itemId: bronze, quality: 0, qty: 1, price })
    expect(ownsRod(zeca, bronze)).toBe(true)
    const bia = player('bia')
    addItem(bia.chest, bronze, 1)
    const rod = { slot: 0, itemId: bronze, quality: 0, qty: 1, price }
    expect(buy(zeca, bia, rod)).toBe(STALL_REFUSAL.alreadyOwned)
    bia.chest = []
    expect(buy(zeca, bia, rod)).toBeNull()
    expect(ownsRod(zeca, bronze)).toBe(false)
  })

  it('keeps one line per buyer and item for an owner who is away, until they read it', () => {
    const zeca = seller(9)
    const bia = player('bia')
    buy(zeca, bia, order(1))
    expect(zeca.stall.unreadSales).toEqual([])
    buy(zeca, bia, order(2), NOW, true)
    buy(zeca, bia, order(3), NOW, true)
    expect(zeca.stall.unreadSales).toEqual([{ name: 'Bia', itemId: 'tomate', qty: 5, reis: 5 * DANILO }])
    readStallSales(zeca)
    expect(zeca.stall.unreadSales).toEqual([])
    expect(stallEarnings(zeca)).toBe(6 * DANILO)
  })

  it('drops the note once nothing waits at the stall any more', () => {
    const zeca = seller(4)
    zeca.stall.slots[1] = { ...zeca.stall.slots[0]! }
    buy(zeca, player('bia'), order(1), NOW, true)
    buy(zeca, player('bia'), order(1, DANILO, 1), NOW, true)
    collectSlot(zeca, 0)
    expect(zeca.stall.unreadSales).not.toEqual([])
    collectSlot(zeca, 1)
    expect(zeca.stall.unreadSales).toEqual([])
  })
})

describe('collecting and taking back', () => {
  it('pays a slot once, and frees it only when nothing is left for sale', () => {
    const zeca = seller(3)
    const bia = player('bia')
    expect(collectSlot(zeca, 0)).toBe(STALL_REFUSAL.nothingToCollect)
    buy(zeca, bia, order(1))
    expect(collectSlot(zeca, 0)).toBe(DANILO)
    expect(collectSlot(zeca, 0)).toBe(STALL_REFUSAL.nothingToCollect)
    expect(zeca.stall.slots[0]).toMatchObject({ qty: 2, sold: 0 })
    buy(zeca, bia, order(2))
    expect(isStallOpen(zeca)).toBe(false)
    expect(collectSlot(zeca, 0)).toBe(2 * DANILO)
    expect(zeca.stall.slots[0]).toBeNull()
    expect(zeca.wallet.reis).toBe(RICH + 3 * DANILO)
  })

  it('collects every slot at once, each item keeping its place', () => {
    const zeca = seller(2)
    addItem(zeca.inventory, TOMATO.itemId, 4, TOMATO.quality)
    putOnStall(zeca, { ...TOMATO, qty: 4, price: DANILO })
    const bia = player('bia')
    buy(zeca, bia, order(2))
    buy(zeca, bia, order(1, DANILO, 1))
    expect(collectStall(zeca)).toBe(3 * DANILO)
    expect(collectStall(zeca)).toBe(STALL_REFUSAL.nothingToCollect)
    expect(zeca.stall.slots[0]).toBeNull()
    expect(zeca.stall.slots[1]).toMatchObject({ qty: 3, sold: 0 })
  })

  it('gives unsold units back; taking the last ones collects what the slot sold', () => {
    const zeca = seller(5)
    buy(zeca, player('bia'), order(1))
    expect(withdrawFromStall(zeca, 0, 1)).toBe(0)
    expect(zeca.stall.slots[0]).toMatchObject({ qty: 3, sold: 1 })
    expect(withdrawFromStall(zeca, 0, 4)).toBe(STALL_REFUSAL.notEnoughItems)
    expect(withdrawFromStall(zeca, 0, 3)).toBe(DANILO)
    expect(zeca.stall.slots[0]).toBeNull()
    expect(countOf(zeca.inventory, TOMATO.itemId, TOMATO.quality)).toBe(4)
    expect(withdrawFromStall(zeca, 0, 1)).toBe(STALL_REFUSAL.emptySlot)
  })

  it('leaves the item on the stall when the Bolsa is full', () => {
    const zeca = seller(5)
    fillBag(zeca)
    expect(zeca.inventory).toHaveLength(INVENTORY.bagSlots)
    expect(withdrawFromStall(zeca, 0, 5)).toBe(STALL_REFUSAL.bagFull)
    expect(zeca.stall.slots[0]).toMatchObject({ qty: 5 })
  })
})
