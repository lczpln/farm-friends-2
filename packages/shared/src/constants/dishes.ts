import { HOUR_MS } from './time'
import { isOvenProduct, recipeFor, type OvenProduct } from './oven'
import { isStoveProduct, stoveRecipeFor, type StoveProduct } from './stove'

/** Everything the farmer cooks, in the yard's oven or on the kitchen's stove. */
export type DishId = OvenProduct | StoveProduct

/**
 * The farmer's belly, in whole per cents (Lucas 2027-01-01): each dish fills its share, wherever it was cooked, and one eats
 * again as soon as the next dish fits. The fixed part keeps the better dish the better meal: by energy alone, a belly of
 * the cheapest would give as much as one of the best (docs/design/cozinha.md).
 */
export const SATIETY = {
  full: 100,
  /** What any dish fills, and what each point of its energy adds. */
  aDish: 15,
  perEnergy: 1,
  /** A full belly is empty again after this long. */
  emptiesInMs: 4 * HOUR_MS,
} as const

export function isDish(value: unknown): value is DishId {
  return isOvenProduct(value) || isStoveProduct(value)
}

export function dishOf(id: string) {
  return recipeFor(id) ?? stoveRecipeFor(id)
}
