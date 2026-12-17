import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { BARN_ANIMAL, CHEESE_VALUE_FACTOR, MILK_BASE_PRICE } from '../constants/barn'
import { FARM_REFUSAL } from '../farming/plots'
import { shipItem, shippingValue } from '../farming/shipping'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { BARN_ITEM_ID } from '../items/barn'
import { itemInfo } from '../items/catalogue'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { priceAtQuality } from '../quality/quality'
import { milkAnimal, newBarnAnimal } from './barn'

/** 2026-12-06 22:00 in Brasília. */
const EVENING = Date.UTC(2026, 11, 7, 1)

function doc() {
  const d = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'S', biome: 'rio', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 0, y: 0 },
    now: EVENING,
  })
  d.barn = {
    size: 4,
    animals: [newBarnAnimal(0, BARN_ANIMAL.vaca, 0), newBarnAnimal(1, BARN_ANIMAL.cabra, 1)],
  }
  return d
}

const TIERS = [0, 1, 2, 3]
const pricesOf = (id: string) => TIERS.map((tier) => priceAtQuality(itemInfo(id)!.sellPrice, tier))

describe('milk and cheese prices (#204)', () => {
  it('match the owner-approved table', () => {
    expect(pricesOf(BARN_ITEM_ID.leiteVaca)).toEqual([1000, 1250, 1750, 2500])
    expect(pricesOf(BARN_ITEM_ID.leiteCabra)).toEqual([1600, 2000, 2800, 4000])
    expect(pricesOf(BARN_ITEM_ID.queijo)).toEqual([1600, 2000, 2800, 4000])
    expect(pricesOf(BARN_ITEM_ID.queijoCabra)).toEqual([2560, 3200, 4480, 6400])
  })

  it('makes each cheese worth 1.6 times its milk', () => {
    expect(CHEESE_VALUE_FACTOR).toBe(1.6)
    expect(itemInfo(BARN_ITEM_ID.queijo)!.sellPrice).toBe(MILK_BASE_PRICE.vaca * CHEESE_VALUE_FACTOR)
    expect(itemInfo(BARN_ITEM_ID.queijoCabra)!.sellPrice).toBe(MILK_BASE_PRICE.cabra * CHEESE_VALUE_FACTOR)
  })

  it('sells milk and cheese in the shipping box at their tier', () => {
    const d = doc()
    addItem(d.inventory, BARN_ITEM_ID.leiteCabra, 1, 3)
    addItem(d.inventory, BARN_ITEM_ID.queijo, 1, 0)
    expect(shipItem(d, BARN_ITEM_ID.leiteCabra, 1, 3, EVENING)).toBeNull()
    expect(shipItem(d, BARN_ITEM_ID.queijo, 1, 0, EVENING)).toBeNull()
    expect(shippingValue(d)).toBe(4000 + 1600)
  })
})

describe('milking', () => {
  it("moves the milk to the bag as the animal's kind with its tier, once", () => {
    const d = doc()
    d.barn.animals[0]!.milk = 2
    d.barn.animals[1]!.milk = 3
    expect(milkAnimal(d, 0)).toBeNull()
    expect(milkAnimal(d, 1)).toBeNull()
    expect(countOf(d.inventory, BARN_ITEM_ID.leiteVaca, 2)).toBe(1)
    expect(countOf(d.inventory, BARN_ITEM_ID.leiteCabra, 3)).toBe(1)
    expect(d.barn.animals[0]!.milk).toBeNull()
  })

  it('leaves the milk in the animal when the Bolsa is full (#410)', () => {
    const d = doc()
    d.barn.animals[0]!.milk = 2
    fillBag(d)
    expect(milkAnimal(d, 0)).toBe(FARM_REFUSAL.bagFull)
    expect(d.barn.animals[0]!.milk).toBe(2)
  })

  it('refuses an animal with no milk or one that is not there', () => {
    const d = doc()
    expect(milkAnimal(d, 0)).toBe(FARM_REFUSAL.noMilk)
    expect(milkAnimal(d, 7)).toBe(FARM_REFUSAL.noAnimal)
  })
})
