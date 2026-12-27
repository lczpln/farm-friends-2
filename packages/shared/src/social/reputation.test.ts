import { describe, expect, it } from 'vitest'
import { DAY_MS } from '../constants/time'
import { createPlayerDoc, type PlayerDoc } from '../player'
import { defaultStarterLook } from '../account'
import { brazilDay } from '../time/brazilTime'
import {
  addReputation,
  creditGift,
  dailyDrift,
  orderPayFor,
  reputationOf,
  reputationTitle,
  shopPriceFor,
  theftMsOf,
} from './reputation'
import { finishTheftVisit, receiveStolen, recoverStolen } from './theft'
import { buyFeedAtStall, buySeedAtStall, sellAtStall, stallQuote, stallRatioOf, stallUnitPrice } from '../village/stall'
import { buyFishingGear } from '../fishing/gear'
import { FISHING_SHOP, isRodItem } from '../fishing/catalogue'
import { INVENTORY } from '../constants/inventory'
import { addItem } from '../inventory/inventory'
import { buyFromCrate } from '../farming/seedCrate'
import { CROPS } from '../items'
import { itemInfo } from '../items/catalogue'

const NOW = Date.UTC(2026, 11, 23, 15)

function player(reputation = 0, id = 'ana'): PlayerDoc {
  const doc = createPlayerDoc({
    id,
    look: defaultStarterLook('mulher'),
    farm: { name: id, biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
  Object.assign(doc, { reputation, reputationDay: brazilDay(NOW) })
  return doc
}

describe('reputation (#646)', () => {
  it('drifts by the agreed anchors and never lets fewer points overtake more', () => {
    expect([1, 30, 70, 100].map(dailyDrift)).toEqual([1, 2, 5, 10])
    for (let m = 1; m <= 100; m++) expect(m - dailyDrift(m)).toBeGreaterThanOrEqual(m - 1 - dailyDrift(m - 1))
  })

  it('counts the days away once, the same on both sides, and stops at zero', () => {
    for (const side of [1, -1]) {
      const doc = player(100 * side)
      expect(reputationOf(doc, NOW)).toBe(100 * side)
      expect(reputationOf(doc, NOW + DAY_MS)).toBe(90 * side)
      expect(reputationOf(doc, NOW + 365 * DAY_MS)).toBe(0)
      addReputation(doc, 0, NOW + DAY_MS)
      expect(reputationOf(doc, NOW + DAY_MS)).toBe(90 * side)
    }
  })

  it('has no cap on Morro trees but the bar itself', () => {
    const doc = player()
    for (let i = 0; i < 130; i++) addReputation(doc, 1, NOW)
    expect(doc.reputation).toBe(100)
    addReputation(doc, -1, NOW)
    expect(doc.reputation).toBe(99)
  })

  it('credits a gift once per friend per Brasília day', () => {
    const doc = player()
    for (const id of ['bia', 'bia', 'caio']) creditGift(doc, id, NOW)
    expect(doc.reputation).toBe(2)
    creditGift(doc, 'bia', NOW + DAY_MS)
    expect(doc.reputation).toBe(1)
  })

  it('charges the thief at the gate for each theft nobody recovered, once', () => {
    const owner = player(0, 'dona')
    const thief = player()
    thief.steal.visit = { ownerId: owner.id, farm: 'dona', x: 0, y: 0, caught: false, thefts: 0 }
    for (let i = 0; i < 3; i++) receiveStolen(thief, { itemId: 'rabanete', qty: 2, quality: 0 }, NOW, 1, 1, false)
    recoverStolen(owner, thief, 'Ana', NOW)
    expect(thief.reputation).toBe(0)
    finishTheftVisit(thief, NOW)
    finishTheftVisit(thief, NOW)
    expect(thief.reputation).toBe(-6)
    expect(owner.reputation).toBe(0)
  })

  it('shortens only a Malandro theft, in tenths of a second', () => {
    const ms = [100, 0, -5, -10, -25, -50, -75, -100].map((score) => theftMsOf(player(score), NOW))
    expect(ms).toEqual([3000, 3000, 2900, 2800, 2500, 2000, 1500, 1000])
  })

  it('names the bar by its agreed limits', () => {
    const titles = [-100, -90, -89, -10, -9, 0, 9, 10, 89, 90, 100].map(reputationTitle)
    expect(titles).toEqual([
      ...['topBad', 'topBad', 'bad', 'bad', 'neutral', 'neutral'],
      ...['neutral', 'good', 'good', 'topGood', 'topGood'],
    ])
  })

  it('discounts what the shops charge, only for the Gente Boa', () => {
    expect([-100, 0, 30, 100].map((s) => shopPriceFor(player(s), 1000, NOW))).toEqual([1000, 1000, 970, 900])
    const spent = (score: number, buy: (doc: PlayerDoc) => unknown) => {
      const doc = player(score)
      doc.progress.level = 60
      doc.wallet.reis = 1_000_000
      expect(buy(doc)).toBeNull()
      return 1_000_000 - doc.wallet.reis
    }
    // Rounded once, on the whole purchase, at the stall and at the crate alike.
    expect(spent(100, (doc) => buySeedAtStall(doc, 'semente-rabanete', 10, NOW))).toBe(18)
    expect(spent(100, (doc) => buyFromCrate(doc, 'semente-rabanete', 10, NOW, () => 0))).toBe(18)
    expect(spent(100, (doc) => buyFeedAtStall(doc, 3, NOW, true))).toBe(405)
    const seeds = (doc: PlayerDoc) => buySeedAtStall(doc, 'semente-melancia', 10, NOW)
    const rod = FISHING_SHOP.find((offer) => isRodItem(offer.itemId) && offer.price > 0)!
    const gear = (doc: PlayerDoc) => buyFishingGear(doc, rod.itemId, 1, true, NOW)
    for (const buy of [seeds, gear]) {
      expect(spent(-100, buy)).toBe(spent(0, buy))
      expect(spent(100, buy)).toBeLessThan(spent(0, buy))
    }
  })

  it('never lets a discounted purchase be sold for more', () => {
    const goods = [
      ...CROPS.map((crop) => ({ itemId: crop.seedId, price: crop.seedPrice })),
      ...FISHING_SHOP.filter((offer) => offer.price > 0),
    ]
    for (const { itemId, price } of goods) {
      for (const qty of [1, INVENTORY.stackMax]) {
        const cheapest = shopPriceFor(player(100), price, NOW, qty)
        expect(stallQuote([{ itemId, quality: 0, qty }], 0.65)).toBeLessThan(cheapest)
        expect(itemInfo(itemId)!.sellPrice * qty).toBeLessThan(cheapest)
      }
    }
  })

  it('raises only the Malandro stall price and only the Gente Boa order pay', () => {
    expect([100, 0, -50, -100].map((s) => stallRatioOf(player(s), NOW))).toEqual([0.5, 0.5, 0.575, 0.65])
    expect([-100, 0, 50, 100].map((s) => orderPayFor(player(s), 200, NOW))).toEqual([200, 200, 210, 220])
  })

  it('puts the Malandro bonus on the whole sale, so cheap goods get it too', () => {
    const sold = (score: number, itemId: string, qty: number) => {
      const doc = player(score)
      addItem(doc.inventory, itemId, qty)
      const { reis, refusal } = sellAtStall(doc, [{ itemId, qty, quality: 0 }], NOW)
      expect(refusal).toBeNull()
      return reis
    }
    // A radish is worth 1 here: +30% is nothing on one of them and 3 on ten.
    expect(stallUnitPrice({ itemId: 'rabanete', quality: 0 })).toBe(1)
    expect([1, 10].map((qty) => sold(-100, 'rabanete', qty))).toEqual([1, 13])
    expect([0, 100].map((score) => sold(score, 'rabanete', 10))).toEqual([10, 10])
    // Ana's tools have one resale price.
    const rod = FISHING_SHOP.find((offer) => isRodItem(offer.itemId) && offer.price > 0)!.itemId
    expect(stallQuote([{ itemId: rod, qty: 1, quality: 0 }], 0.65)).toBe(itemInfo(rod)!.sellPrice)
  })
})
