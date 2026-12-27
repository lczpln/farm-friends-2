/** What the kitchen's stove and the yard's oven cook, in one shape: the recipe tables and the timeline read it. */
import { COMMON_FISH, cookingXp, itemInfo, itemsServingAs, OVEN, STOVE, type Ingredient } from '@ff2/shared'
import { COOKING } from '../guideTexts'
import { COMMON_FISH_KEY } from '../itemLinks'
import type { Material } from './materials'

interface Recipe {
  product: string
  name: string
  level: number
  minutes: number
  /** What eating the dish gives. */
  energy: number
  price: number
  work: number
  ingredients: readonly Ingredient[]
}

export interface DishRow extends Recipe {
  /** For taking it off the fire at the Nível the recipe opens. */
  xp: number
  materials: readonly Material[]
}

/** Any common fish is drawn as the first of them, as in the game's book. */
function materialOf({ itemId, units }: Ingredient): Material {
  const name = itemId === COMMON_FISH ? COOKING.commonFish(units) : COOKING.ingredient(itemInfo(itemId)!.name, units)
  const key = itemId === COMMON_FISH ? COMMON_FISH_KEY : undefined
  return { icon: itemsServingAs(itemId)[0]!, key, name, qty: units }
}

const rowOf = (recipe: Recipe): DishRow => ({
  ...recipe,
  xp: cookingXp(recipe.level, recipe.work),
  materials: recipe.ingredients.map(materialOf),
})

export const stoveDishes: readonly DishRow[] = STOVE.recipes.map(rowOf)
export const ovenDishes: readonly DishRow[] = OVEN.recipes
  .map(({ input, units, ...recipe }) => rowOf({ ...recipe, ingredients: [{ itemId: input, units }] }))
  .sort((a, b) => a.level - b.level)
