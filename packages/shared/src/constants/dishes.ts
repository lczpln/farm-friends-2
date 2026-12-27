import { isOvenProduct, recipeFor, type OvenProduct } from './oven'
import { isStoveProduct, stoveRecipeFor, type StoveProduct } from './stove'

/** Everything the farmer cooks, in the yard's oven or on the kitchen's stove. */
export type DishId = OvenProduct | StoveProduct

/** Hours before the next meal, whichever dish it was and wherever it was cooked (Lucas 2026-12-26). */
export const MEAL_WAIT_HOURS = 4

export function isDish(value: unknown): value is DishId {
  return isOvenProduct(value) || isStoveProduct(value)
}

export function dishOf(id: string) {
  return recipeFor(id) ?? stoveRecipeFor(id)
}
