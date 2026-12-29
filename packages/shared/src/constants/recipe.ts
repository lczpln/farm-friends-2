import { FISH, fishItemId } from '../fishing/catalogue'

/** In a recipe, any common fish. A rare one goes in by its own name, only in the oven (Lucas 2026-12-26). */
export const COMMON_FISH = 'peixe-comum'
const COMMON_FISH_IDS: readonly string[] = FISH.filter(({ rarity }) => rarity === 'comum').map(fishItemId)

export interface Ingredient {
  itemId: string
  units: number
}

/** The items that serve as an ingredient. */
export function itemsServingAs(itemId: string): readonly string[] {
  return itemId === COMMON_FISH ? COMMON_FISH_IDS : [itemId]
}

/** The most kinds of ingredient in a dish: what the recipe's receipt has room for. */
export const RECIPE_KINDS_MAX = 3

interface RecipeSheet {
  level: number
  minutes: number
  /** What eating it gives. */
  energy: number
  price: number
  /** What making it is worth as XP (`cookingXp`). */
  work: number
}

/** A dish of the oven or of the stove. */
export interface Recipe<Product extends string = string> extends RecipeSheet {
  /** Its item, and its icon. */
  product: Product
  name: string
  ingredients: readonly Ingredient[]
  /** How many lenha it burns. With none it never meets the fire, which stays out while it is made (Lucas 2026-12-29). */
  lenha: number
}

const LENHA_A_DISH = 1

/** A line of a recipe table: the dish, its numbers, its `lenha` where it is not one, and the units of each ingredient. */
export function recipe<const Product extends string>(
  product: Product,
  name: string,
  sheet: RecipeSheet & Partial<Pick<Recipe, 'lenha'>>,
  units: Readonly<Record<string, number>>,
): Recipe<Product> {
  const ingredients = Object.entries(units).map(([itemId, units]) => ({ itemId, units }))
  return { product, name, lenha: LENHA_A_DISH, ...sheet, ingredients }
}
