import { countOf, itemInfo, OVEN, QUALITY_TIERS, type PlayerDoc } from '@ff2/shared'
import { COOKING_PLACE, COOKING_TEXT } from '../constants/cooking'
import { firstToCook } from '../ui/RecipeBook'
import { cookLabel } from './cookLabel'

export type OvenRecipe = (typeof OVEN.recipes)[number]

/** Spend the lowest sufficient tier. A pair cannot come from two different stacks of stars. */
export function ovenRecipes(doc: Pick<PlayerDoc, 'inventory' | 'progress'>) {
  const wood = countOf(doc.inventory, OVEN.fuel)
  return OVEN.recipes.map((recipe) => {
    const stocks = Array.from({ length: QUALITY_TIERS }, (_, q) => countOf(doc.inventory, recipe.input, q))
    const locked = doc.progress.level < recipe.level
    const quality = stocks.findIndex((count) => count >= recipe.units)
    const have = stocks[quality] ?? Math.max(...stocks)
    const ingredient = itemInfo(recipe.input)!.name
    const reason = !wood
      ? COOKING_TEXT.noFuel
      : quality >= 0
        ? undefined
        : stocks.reduce((sum, n) => sum + n, 0) >= recipe.units
          ? 'Use a mesma qualidade'
          : COOKING_TEXT.missing(ingredient)
    return { recipe, ingredient, have, wood, locked, quality, reason, available: !locked && !reason }
  })
}

export function firstRecipe(rows: ReturnType<typeof ovenRecipes>) {
  return firstToCook(rows).recipe
}

export function bakeLabel({ quality, ingredient, recipe, reason }: ReturnType<typeof ovenRecipes>[number]) {
  return reason ?? cookLabel(COOKING_PLACE.oven.verb, { itemId: recipe.input, name: ingredient }, quality)
}
