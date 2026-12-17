import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { feedAnimal } from '../animals/animals'
import { EGG_BASE_PRICE, SILO_CAPACITY } from '../constants/coop'
import { FARM_REFUSAL } from '../farming/plots'
import { shipItem } from '../farming/shipping'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { COOP_ITEM_ID } from '../items/coop'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { QUALITY_NAMES, priceAtQuality } from '../quality/quality'
import { shippingValue } from '../farming/shipping'
import { grindFeed, newHen, storeInSilo, takeEgg } from './coop'

/** 2026-12-06 22:00 in Brasília. */
const EVENING = Date.UTC(2026, 11, 7, 1)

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
    hens: Array.from({ length: hens }, (_, i) => newHen(i)),
    silo: { built: silo, portions: 0 },
  }
  return d
}

describe('egg tiers and prices', () => {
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
    expect(feedAnimal(d, { coop: 0 })).toBe(FARM_REFUSAL.noFeed)
    addItem(d.inventory, COOP_ITEM_ID.racao, 2)
    expect(feedAnimal(d, { coop: 0 })).toBeNull()
    expect(d.coop.hens[0]!.slot).toBe(1)
    expect(countOf(d.inventory, COOP_ITEM_ID.racao)).toBe(1)
    expect(feedAnimal(d, { coop: 0 })).toBe(FARM_REFUSAL.slotFull)
    expect(feedAnimal(d, { coop: 9 })).toBe(FARM_REFUSAL.noHen)
  })

  it('moves the egg to the bag with its tier, once', () => {
    const d = doc()
    expect(takeEgg(d, 0)).toBe(FARM_REFUSAL.nestEmpty)
    d.coop.hens[0]!.nest = 2
    expect(takeEgg(d, 0)).toBeNull()
    expect(countOf(d.inventory, COOP_ITEM_ID.ovo, 2)).toBe(1)
    expect(d.coop.hens[0]!.nest).toBeNull()
  })

  it('leaves the egg in the nest when the Bolsa is full (#410)', () => {
    const d = doc()
    d.coop.hens[0]!.nest = 1
    fillBag(d)
    expect(takeEgg(d, 0)).toBe(FARM_REFUSAL.bagFull)
    expect(d.coop.hens[0]!.nest).toBe(1)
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

describe('the silo', () => {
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
