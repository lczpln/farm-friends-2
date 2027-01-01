import { describe, expect, it } from 'vitest'
import {
  BARN_ITEM_ID,
  COOP_ITEM_ID,
  cropById,
  FISH,
  fishItemId,
  itemInfo,
  itemsServingAs,
  MAX_QUALITY,
  maxEnergyForLevel,
  ORCHARD,
  OVEN,
  priceAtQuality,
  RECIPE_KINDS_MAX,
  STOVE,
  type Ingredient,
  type Recipe,
} from '../index'

const BOOKS: readonly (readonly [string, readonly Recipe[]])[] = [
  ['oven', OVEN.recipes],
  ['stove', STOVE.recipes],
]
const DISHES = BOOKS.flatMap(([, recipes]) => recipes)
/** What a well-fed animal gives and the machines make of it, always with all its stars. */
const FROM_ANIMALS: readonly string[] = [COOP_ITEM_ID.ovo, COOP_ITEM_ID.maionese, ...Object.values(BARN_ITEM_ID)]
/** The least a dish pays over its ingredients sold one by one (Lucas 2026-12-29), a little under 20 % as prices are rounded. */
const COOK_PAYS = 1.18
/** The biggest part of the energy bar a dish gives. */
const MEAL_SHARE_MAX = 0.2

/** What a unit sells for, the dearest of what serves. */
const unitPrice = (itemId: string, quality: number) =>
  Math.max(...itemsServingAs(itemId).map((id) => priceAtQuality(itemInfo(id)!.sellPrice, quality)))
const soldApart = (ingredients: readonly Ingredient[], qualityOf: (itemId: string) => number) =>
  ingredients.reduce((sum, { itemId, units }) => sum + units * unitPrice(itemId, qualityOf(itemId)), 0)

/** The Nível from which something is planted, picked or fished. */
function levelOf(itemId: string): number {
  const fish = FISH.find((sheet) => fishItemId(sheet) === itemId)
  const tree = ORCHARD.find(({ fruit }) => fruit === itemId)
  return cropById(itemId)?.unlockLevel ?? tree?.level ?? fish?.refLevel ?? 0
}

describe('the recipes', () => {
  it.each(BOOKS)('of the %s go by Nível, as its book needs them', (_, recipes) => {
    const levels = recipes.map(({ level }) => level)
    expect(levels).toEqual([...levels].sort((a, b) => a - b))
  })

  it('are each a dish of its own, of things that exist and fit on the receipt', () => {
    expect(new Set(DISHES.map(({ product }) => product)).size).toBe(DISHES.length)
    for (const { name, ingredients } of DISHES) {
      expect(ingredients.length, name).toBeLessThanOrEqual(RECIPE_KINDS_MAX)
      for (const { itemId } of ingredients)
        for (const id of itemsServingAs(itemId)) expect(itemInfo(id), `${name}: ${id}`).toBeDefined()
    }
  })

  it('open no sooner than what goes in them', () => {
    for (const { name, level, ingredients } of DISHES)
      for (const { itemId } of ingredients) expect(level, `${name}: ${itemId}`).toBeGreaterThanOrEqual(levelOf(itemId))
  })

  it('give at most a fifth of the energy bar', () => {
    for (const { name, level, energy } of DISHES)
      expect(energy / maxEnergyForLevel(level), name).toBeLessThanOrEqual(MEAL_SHARE_MAX)
  })

  it('sell for more than their ingredients one by one, at any stars', () => {
    for (const { name, price, ingredients } of DISHES)
      for (let quality = 0; quality <= MAX_QUALITY; quality++)
        expect(priceAtQuality(price, quality), `${name} ${quality}`).toBeGreaterThan(
          soldApart(ingredients, () => quality),
        )
  })

  it('pay for the cooking even with plain crops beside the three stars of eggs, milk and cheese', () => {
    for (const { name, price, ingredients } of DISHES) {
      const qualityOf = (itemId: string) => (FROM_ANIMALS.includes(itemId) ? MAX_QUALITY : 0)
      const worst = Math.min(...ingredients.map(({ itemId }) => qualityOf(itemId)))
      const apart = soldApart(ingredients, qualityOf)
      expect(priceAtQuality(price, worst) / apart, name).toBeGreaterThan(COOK_PAYS)
    }
  })

  it('never put a rare fish on the stove', () => {
    const fish = new Set(FISH.map(fishItemId))
    for (const { name, ingredients } of STOVE.recipes)
      for (const { itemId } of ingredients) expect(fish.has(itemId), `${name}: ${itemId}`).toBe(false)
  })
})
