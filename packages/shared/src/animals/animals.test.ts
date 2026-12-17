import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { PRODUCT_STREAK_STEPS } from '../constants/animals'
import { BARN_ANIMAL } from '../constants/barn'
import { newBarnAnimal } from '../barn/barn'
import { newHen, takeEgg } from '../coop/coop'
import { FARM_REFUSAL } from '../farming/plots'
import { addItem, countOf } from '../inventory/inventory'
import { BARN_ITEM_ID } from '../items/barn'
import { COOP_ITEM_ID } from '../items/coop'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { milkAnimal } from '../barn/barn'
import { feedAnimal, nightMeal, productTierOf, settleAnimals } from './animals'

/** 2026-12-06 22:00 in Brasília. */
const EVENING = Date.UTC(2026, 11, 7, 1)
const DAY = 86_400_000

/** A farm with a built coop of `hens` hens and a built barn of `cows` cows, one per stall from 0. */
function doc({ hens = 0, cows = 0, silo = false } = {}) {
  const d = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('homem'),
    farm: { name: 'S', biome: 'rio', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 0, y: 0 },
    now: EVENING,
  })
  d.coop = {
    size: hens > 0 ? 4 : 0,
    hens: Array.from({ length: hens }, (_, i) => newHen(i)),
    silo: { built: silo, portions: 0 },
  }
  d.barn = {
    size: cows > 0 ? 4 : 0,
    animals: Array.from({ length: cows }, (_, i) => newBarnAnimal(i, BARN_ANIMAL.vaca, i)),
  }
  return d
}

describe('product tiers', () => {
  it('maps a streak to the owner-approved tier for eggs and milk, the lower one holding between steps', () => {
    const tiers = [0, 1, 2, 3, 4, 5, 6, 7, 30].map(productTierOf)
    expect(tiers).toEqual([null, 0, 1, 1, 2, 2, 2, 3, 3])
    expect(PRODUCT_STREAK_STEPS).toEqual([1, 2, 4, 7])
  })
})

describe('feeding', () => {
  it('puts one racao in a barn trough slot and refuses an unknown animal', () => {
    const d = doc({ cows: 1 })
    addItem(d.inventory, COOP_ITEM_ID.racao, 2)
    expect(feedAnimal(d, { barn: 0 })).toBeNull()
    expect(d.barn.animals[0]!.slot).toBe(1)
    expect(feedAnimal(d, { barn: 0 })).toBe(FARM_REFUSAL.slotFull)
    expect(feedAnimal(d, { barn: 5 })).toBe(FARM_REFUSAL.noAnimal)
    expect(feedAnimal(d, { coop: 0 })).toBe(FARM_REFUSAL.noHen)
  })
})

describe('the night meal', () => {
  it('lays an egg for a fed hen, resets an unfed one, and keeps a full nest', () => {
    const d = doc({ hens: 3 })
    const [fed, unfed, full] = d.coop.hens as [Hen, Hen, Hen]
    unfed.streak = 5
    fed.slot = 1
    full.slot = 1
    full.nest = 0
    full.streak = 1
    nightMeal(d)
    expect(fed).toMatchObject({ slot: 0, streak: 1, nest: 0 })
    expect(unfed).toMatchObject({ slot: 0, streak: 0, nest: null })
    expect(full).toMatchObject({ slot: 0, streak: 2, nest: 0 })
  })

  it('gives a fed cow milk of her streak tier, resets an unfed one, and unmilked milk blocks new milk', () => {
    const d = doc({ cows: 3 })
    const [fed, unfed, full] = d.barn.animals as [Animal, Animal, Animal]
    fed.slot = 1
    fed.streak = 3
    unfed.streak = 6
    full.slot = 1
    full.streak = 6
    full.milk = 1
    nightMeal(d)
    expect(fed).toMatchObject({ slot: 0, streak: 4, milk: 2 })
    expect(unfed).toMatchObject({ slot: 0, streak: 0, milk: null })
    expect(full).toMatchObject({ slot: 0, streak: 7, milk: 1 })
  })

  it('has the silo fill hens and barn animals one portion each, the coop first and the barn by stall when short', () => {
    const d = doc({ hens: 2, cows: 3, silo: true })
    d.barn.animals[0]!.stall = 2
    d.barn.animals[2]!.stall = 0
    d.coop.silo.portions = 3
    nightMeal(d)
    expect(d.coop.hens.map((hen) => hen.slot)).toEqual([1, 1])
    expect(d.barn.animals.map((animal) => animal.slot)).toEqual([0, 0, 1])
    expect(d.coop.silo.portions).toBe(0)
    d.coop.silo.portions = 10
    nightMeal(d)
    expect(d.barn.animals.map((animal) => animal.slot)).toEqual([1, 1, 1])
    expect(d.coop.silo.portions).toBe(5)
  })
})

describe('settling the animals by the clock', () => {
  it('does nothing before a coop or barn is built, and marks the first look without a meal', () => {
    const d = doc()
    expect(settleAnimals(d, EVENING + DAY)).toBe(false)
    d.barn.size = 4
    d.barn.animals.push(newBarnAnimal(0, BARN_ANIMAL.cabra, 0))
    d.barn.animals[0]!.slot = 1
    settleAnimals(d, EVENING)
    expect(d.barn.animals[0]!.slot).toBe(1)
    settleAnimals(d, EVENING + DAY)
    expect(d.barn.animals[0]).toMatchObject({ slot: 0, streak: 1, milk: 0 })
  })

  it('runs one meal per midnight passed, so a silo feeds hens through days away', () => {
    const d = doc({ hens: 1, silo: true })
    settleAnimals(d, EVENING)
    d.coop.hens[0]!.slot = 1
    d.coop.silo.portions = 5
    settleAnimals(d, EVENING + 3 * DAY)
    expect(d.coop.hens[0]).toMatchObject({ streak: 3, nest: 0 })
    expect(d.coop.silo.portions).toBe(2)
    expect(settleAnimals(d, EVENING + 3 * DAY)).toBe(false)
  })

  it('gives a Perfeito egg and Perfeito milk after 7 fed nights in a row', () => {
    const d = doc({ hens: 1, cows: 1 })
    settleAnimals(d, EVENING)
    for (let night = 1; night <= 7; night++) {
      addItem(d.inventory, COOP_ITEM_ID.racao, 2)
      expect(feedAnimal(d, { coop: 0 })).toBeNull()
      expect(feedAnimal(d, { barn: 0 })).toBeNull()
      settleAnimals(d, EVENING + night * DAY)
      expect(takeEgg(d, 0)).toBeNull()
      expect(milkAnimal(d, 0)).toBeNull()
    }
    expect(countOf(d.inventory, COOP_ITEM_ID.ovo, 3)).toBe(1)
    expect(countOf(d.inventory, BARN_ITEM_ID.leiteVaca, 3)).toBe(1)
  })
})

type Hen = ReturnType<typeof doc>['coop']['hens'][number]
type Animal = ReturnType<typeof doc>['barn']['animals'][number]
