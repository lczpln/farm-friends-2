import {
  COMMON_FISH,
  countOf,
  ingredientsHeld,
  itemInfo,
  itemsServingAs,
  panLoadOf,
  STOVE,
  type PanLoad,
  type PlayerDoc,
  type StoveRecipe,
} from '@ff2/shared'
import { COOKING_PLACE, COOKING_TEXT, PLANK_NAMES } from '../constants/cooking'
import type { BagRecipe } from '../ui/BagPanel'
import { cookLabel } from './cookLabel'

type Ingredient = StoveRecipe['ingredients'][number]
type IngredientRow = BagRecipe['ingredients'][number]

/** What the ingredient is called and drawn as: of the common fish, the one that would go in first. */
function lookOf({ itemId }: Ingredient, load: PanLoad | null) {
  if (itemId !== COMMON_FISH) return { itemId, name: itemInfo(itemId)!.name }
  const fish = itemsServingAs(itemId)
  const first = load?.taken.find((unit) => fish.includes(unit.itemId))?.itemId ?? fish[0]!
  return { itemId: first, name: COOKING_TEXT.commonFish }
}

/** A row for each ingredient. The type keeps how many there are: the receipt has room for three. */
function rowsOf<T extends readonly Ingredient[]>(
  ingredients: T,
  inventory: PlayerDoc['inventory'],
  load: PanLoad | null,
) {
  return ingredients.map((ingredient) => ({
    ...lookOf(ingredient, load),
    have: ingredientsHeld(inventory, ingredient),
    need: ingredient.units,
  })) as { [K in keyof T]: IngredientRow }
}

/** The plank's words: they name the best thing that would leave the Bolsa. */
function labelOf({ taken }: PanLoad): string {
  const best = taken.reduce((best, unit) => (unit.quality > best.quality ? unit : best))
  const itemId = itemsServingAs(COMMON_FISH).includes(best.itemId) ? COMMON_FISH : best.itemId
  const name = PLANK_NAMES[itemId] ?? itemInfo(itemId)!.name
  return cookLabel(COOKING_PLACE.stove.verb, { itemId, name }, best.quality)
}

/** The kitchen's recipes as the Bolsa is now (#803). The pan takes the cheapest units, as the server does (`panLoadOf`). */
export function stoveRecipes({ inventory, progress }: Pick<PlayerDoc, 'inventory' | 'progress'>) {
  const wood = countOf(inventory, STOVE.fuel)
  return STOVE.recipes.map((recipe) => {
    const load = panLoadOf(inventory, recipe.ingredients)
    const ingredients = rowsOf(recipe.ingredients, inventory, load)
    const locked = progress.level < recipe.level
    const lacking = ingredients.find(({ have, need }) => have < need)
    const missing = !wood
      ? { words: COOKING_TEXT.noFuel, icon: STOVE.fuel }
      : lacking && { words: COOKING_TEXT.missing(lacking.name), icon: lacking.itemId }
    return {
      recipe,
      ingredients,
      locked,
      load,
      missing,
      available: !locked && !missing,
      /** The dish's stars. */
      quality: load?.quality ?? 0,
      label: missing || !load ? (missing?.words ?? '') : labelOf(load),
    }
  })
}
