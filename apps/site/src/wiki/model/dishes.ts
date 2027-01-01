/** What the kitchen's stove and the yard's oven cook, in one shape: the recipe tables and the timeline read it. */
import {
  COOKING_STEPS,
  COMMON_FISH,
  cookingXp,
  itemName,
  itemsServingAs,
  OVEN,
  STOVE,
  type Ingredient,
  type Recipe,
  type CookingSpot,
  type CookingStep,
  SATIETY,
  satietyOf,
  type DishId,
} from '@ff2/shared'
import { COOKING } from '../guideTexts'
import { COMMON_FISH_KEY } from '../itemLinks'
import type { Material } from './materials'

export interface DishRow extends Recipe {
  /** For taking it off the fire at the Nível the recipe opens. */
  xp: number
  /** How much of the belly it fills, 0..1. */
  satiety: number
  materials: readonly Material[]
}

/** Any common fish is drawn as the first of them, as in the game's book. */
function materialOf({ itemId, units }: Ingredient): Material {
  const name = itemId === COMMON_FISH ? COOKING.commonFish(units) : COOKING.ingredient(itemName(itemId), units)
  const key = itemId === COMMON_FISH ? COMMON_FISH_KEY : undefined
  return { icon: itemsServingAs(itemId)[0]!, key, name, qty: units }
}

/** The lenha is one more thing to bring; a dish that never meets the fire asks for none. */
const fuelOf = ({ lenha }: Recipe): Ingredient[] => (lenha > 0 ? [{ itemId: OVEN.fuel, units: lenha }] : [])

const rowOf = (recipe: Recipe<DishId>): DishRow => ({
  ...recipe,
  xp: cookingXp(recipe.level, recipe.work),
  satiety: satietyOf(recipe.product) / SATIETY.full,
  materials: [...recipe.ingredients, ...fuelOf(recipe)].map(materialOf),
})

export const stoveDishes: readonly DishRow[] = STOVE.recipes.map(rowOf)
export const ovenDishes: readonly DishRow[] = OVEN.recipes.map(rowOf)

/** The steps of each place's queue, the stove's first. */
export function queueRows(): { spot: CookingSpot; step: CookingStep }[] {
  return (['stove', 'oven'] as const).flatMap((spot) => COOKING_STEPS[spot].map((step) => ({ spot, step })))
}
