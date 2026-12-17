import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { EGG_BASE_PRICE, EGG_STREAK_STEPS, SILO_CAPACITY } from '../constants/coop'
import { FARM_REFUSAL } from '../farming/plots'
import { shipItem } from '../farming/shipping'
import { addItem, countOf } from '../inventory/inventory'
import { COOP_ITEM_ID } from '../items/coop'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { QUALITY_NAMES, priceAtQuality } from '../quality/quality'
import { shippingValue } from '../farming/shipping'
import { feedHen, grindFeed, newHen, nightMeal, eggTierOf, settleCoop, storeInSilo, takeEgg } from './coop'

/** 2026-12-06 22:00 in Brasília. */
const EVENING = Date.UTC(2026, 11, 7, 1)
const DAY = 86_400_000

function doc(hens = 2, silo = false) {
  const d = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('homem'),
    farm: { name: 'S', biome: 'rio', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 0, y: 0 },
    now: EVENING,
  })
  d.coop = {
    size: 4,
    mealDay: 0,
    hens: Array.from({ length: hens }, (_, i) => newHen(i)),
    silo: { built: silo, portions: 0 },
  }
  return d
}

describe('egg tiers and prices', () => {
  it('maps a streak to the owner-approved tier, the lower one holding between steps', () => {
    const tiers = [0, 1, 2, 3, 4, 5, 6, 7, 30].map(eggTierOf)
    expect(tiers).toEqual([null, 0, 1, 1, 2, 2, 2, 3, 3])
    expect(EGG_STREAK_STEPS).toEqual([1, 2, 4, 7])
  })

  it('pays 600, 750, 1,050 and 1,500 réis for Comum, Bom, Ótimo and Perfeito', () => {
    expect([0, 1, 2, 3].map((tier) => priceAtQuality(EGG_BASE_PRICE, tier))).toEqual([600, 750, 1050, 1500])
    expect(QUALITY_NAMES[3]).toBe('Perfeito')
  })

  it('sells eggs in the shipping box at their tier', () => {
    const d = doc()
    addItem(d.inventory, COOP_ITEM_ID.ovo, 1, 3)
    expect(shipItem(d, COOP_ITEM_ID.ovo, 1, 3, EVENING)).toBeNull()
    expect(shippingValue(d)).toBe(1500)
  })

  it('does not sell feed', () => {
    const d = doc()
    addItem(d.inventory, COOP_ITEM_ID.racao, 1)
    expect(shipItem(d, COOP_ITEM_ID.racao, 1, 0, EVENING)).toBe(FARM_REFUSAL.notSellable)
  })
})

describe('feeding and picking eggs', () => {
  it('puts one racao in a hen slot, and refuses a full slot, no feed or an unknown hen', () => {
    const d = doc()
    expect(feedHen(d, 0)).toBe(FARM_REFUSAL.noFeed)
    addItem(d.inventory, COOP_ITEM_ID.racao, 2)
    expect(feedHen(d, 0)).toBeNull()
    expect(d.coop.hens[0]!.slot).toBe(1)
    expect(countOf(d.inventory, COOP_ITEM_ID.racao)).toBe(1)
    expect(feedHen(d, 0)).toBe(FARM_REFUSAL.slotFull)
    expect(feedHen(d, 9)).toBe(FARM_REFUSAL.noHen)
  })

  it('moves the egg to the bag with its tier, once', () => {
    const d = doc()
    expect(takeEgg(d, 0)).toBe(FARM_REFUSAL.nestEmpty)
    d.coop.hens[0]!.nest = 2
    expect(takeEgg(d, 0)).toBeNull()
    expect(countOf(d.inventory, COOP_ITEM_ID.ovo, 2)).toBe(1)
    expect(d.coop.hens[0]!.nest).toBeNull()
  })
})

describe('the grinder rule', () => {
  it('makes 4 racao from 1 milho and 1 from 1 capim', () => {
    const d = doc()
    addItem(d.inventory, 'milho', 1)
    addItem(d.inventory, 'capim', 1)
    expect(grindFeed(d, 'milho')).toBeNull()
    expect(countOf(d.inventory, COOP_ITEM_ID.racao)).toBe(4)
    expect(grindFeed(d, 'capim')).toBeNull()
    expect(countOf(d.inventory, COOP_ITEM_ID.racao)).toBe(5)
  })

  it('refuses what is not in the bag or is not milho or capim', () => {
    const d = doc()
    expect(grindFeed(d, 'milho')).toBe(FARM_REFUSAL.notEnoughItems)
    addItem(d.inventory, 'cenoura', 1)
    expect(grindFeed(d, 'cenoura')).toBe(FARM_REFUSAL.notGrindable)
  })
})

describe('the night meal', () => {
  it('lays an egg for a fed hen, resets an unfed one, and keeps a full nest', () => {
    const d = doc(3)
    const [fed, unfed, full] = d.coop.hens as [
      (typeof d.coop.hens)[0],
      (typeof d.coop.hens)[0],
      (typeof d.coop.hens)[0],
    ]
    unfed.streak = 5
    fed.slot = 1
    full.slot = 1
    full.nest = 0
    full.streak = 1
    nightMeal(d.coop)
    expect(fed).toMatchObject({ slot: 0, streak: 1, nest: 0 })
    expect(unfed).toMatchObject({ slot: 0, streak: 0, nest: null })
    expect(full).toMatchObject({ slot: 0, streak: 2, nest: 0 })
  })

  it('has the silo fill every empty slot, never below 0 or above its capacity', () => {
    const d = doc(3, true)
    d.coop.silo.portions = 2
    nightMeal(d.coop)
    expect(d.coop.hens.map((h) => h.slot)).toEqual([1, 1, 0])
    expect(d.coop.silo.portions).toBe(0)
    d.coop.silo.portions = 5
    nightMeal(d.coop)
    expect(d.coop.silo.portions).toBeGreaterThanOrEqual(0)
  })

  it('stores feed up to the capacity and refuses a missing or full silo', () => {
    const d = doc(1)
    addItem(d.inventory, COOP_ITEM_ID.racao, 300)
    expect(storeInSilo(d, 10)).toBe(FARM_REFUSAL.noSilo)
    d.coop.silo.built = true
    expect(storeInSilo(d, 1000)).toBeNull()
    expect(d.coop.silo.portions).toBe(SILO_CAPACITY)
    expect(countOf(d.inventory, COOP_ITEM_ID.racao)).toBe(60)
    expect(storeInSilo(d, 1)).toBe(FARM_REFUSAL.siloFull)
  })
})

describe('settling the coop by the clock', () => {
  it('does nothing before the coop is built, and marks the first look without a meal', () => {
    const d = doc()
    d.coop.size = 0
    expect(settleCoop(d, EVENING + DAY)).toBe(false)
    d.coop.size = 4
    d.coop.hens[0]!.slot = 1
    settleCoop(d, EVENING)
    expect(d.coop.hens[0]!.slot).toBe(1)
  })

  it('runs one meal per midnight passed, so a silo feeds hens through days away', () => {
    const d = doc(1, true)
    settleCoop(d, EVENING)
    d.coop.hens[0]!.slot = 1
    d.coop.silo.portions = 5
    settleCoop(d, EVENING + 3 * DAY)
    expect(d.coop.hens[0]).toMatchObject({ streak: 3, nest: 0 })
    expect(d.coop.silo.portions).toBe(2)
    expect(settleCoop(d, EVENING + 3 * DAY)).toBe(false)
  })

  it('gives a Perfeito egg after 7 fed nights in a row', () => {
    const d = doc(1)
    settleCoop(d, EVENING)
    for (let night = 1; night <= 7; night++) {
      addItem(d.inventory, COOP_ITEM_ID.racao, 1)
      expect(feedHen(d, 0)).toBeNull()
      settleCoop(d, EVENING + night * DAY)
      expect(takeEgg(d, 0)).toBeNull()
    }
    expect(countOf(d.inventory, COOP_ITEM_ID.ovo, 3)).toBe(1)
  })
})
