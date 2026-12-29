import {
  COMMON_FISH,
  countOf,
  fuelUnitsOf,
  ingredientsHeld,
  itemInfo,
  itemsServingAs,
  panLoadOf,
  type Ingredient,
  type PanLoad,
  type PlayerDoc,
} from '@ff2/shared'
import { COOKING_PLACE, COOKING_TEXT, type CookingPlaceId, type RecipeOf } from '../constants/cooking'
import { starredWith } from './starredWith'

/** What the ingredient is called and drawn as: of the common fish, the one that would go in first. */
function lookOf({ itemId }: Ingredient, load: PanLoad | null) {
  if (itemId !== COMMON_FISH) return { itemId, name: itemInfo(itemId)!.name }
  const fish = itemsServingAs(itemId)
  const first = load?.taken.find((unit) => fish.includes(unit.itemId))?.itemId ?? fish[0]!
  return { itemId: first, name: COOKING_TEXT.commonFish }
}

/** The best thing that would leave the Bolsa, said when it has stars. */
function bestOf({ taken }: PanLoad, takesAnyFish: boolean): string | undefined {
  const best = taken.reduce((best, unit) => (unit.quality > best.quality ? unit : best))
  const isCommon = takesAnyFish && itemsServingAs(COMMON_FISH).includes(best.itemId)
  const name = isCommon ? COOKING_TEXT.commonFish : itemInfo(best.itemId)!.name
  return starredWith({ itemId: isCommon ? COMMON_FISH : best.itemId, name }, best.quality)
}

function rowOf<Place extends CookingPlaceId>(
  place: Place,
  recipe: RecipeOf<Place>,
  { inventory, progress }: Pick<PlayerDoc, 'inventory' | 'progress'>,
) {
  const { fuel, verb } = COOKING_PLACE[place]
  const logs = fuelUnitsOf(recipe)
  const load = panLoadOf(inventory, recipe.ingredients)
  const ingredients = recipe.ingredients.map((ingredient) => ({
    ...lookOf(ingredient, load),
    have: ingredientsHeld(inventory, ingredient),
    need: ingredient.units,
  }))
  const takesAnyFish = recipe.ingredients.some(({ itemId }) => itemId === COMMON_FISH)
  const locked = progress.level < recipe.level
  const lacking = ingredients.find(({ have, need }) => have < need)
  const missing =
    countOf(inventory, fuel) < logs
      ? { words: COOKING_TEXT.noFuel, icon: fuel }
      : lacking && { words: COOKING_TEXT.missing(lacking.name), icon: lacking.itemId }
  return {
    recipe,
    ingredients,
    locked,
    missing,
    available: !locked && !missing,
    /** The dish's stars, those of the worst thing that would go in. */
    quality: load?.quality ?? 0,
    /** What it burns. */
    cost: logs ? { itemId: fuel, qty: logs } : undefined,
    label: missing?.words ?? (recipe.isRaw ? COOKING_TEXT.serveRaw : verb),
    note: missing || !load ? undefined : bestOf(load, takesAnyFish),
  }
}
export type RecipeRow<Place extends CookingPlaceId = CookingPlaceId> = ReturnType<typeof rowOf<Place>>

/** The recipes of a place as the Bolsa is now. It takes the cheapest units, as the server does (`panLoadOf`). */
export function recipeRows<Place extends CookingPlaceId>(
  place: Place,
  doc: Pick<PlayerDoc, 'inventory' | 'progress'>,
): RecipeRow<Place>[] {
  const recipes: readonly RecipeOf<Place>[] = COOKING_PLACE[place].recipes
  return recipes.map((recipe) => rowOf(place, recipe, doc))
}

/**
 * The order a book shows its rows in, given by Nível. As Tia Lurdinha's seeds (Lucas 2026-12-27): what can be made now,
 * from the newest dish to the oldest, then what lacks something, then the locked ones, the next to unlock first.
 */
export function inBookOrder<Row extends Pick<RecipeRow, 'available' | 'locked'>>(rows: readonly Row[]): Row[] {
  const newestFirst = rows.filter(({ locked }) => !locked).reverse()
  return [
    ...newestFirst.filter(({ available }) => available),
    ...newestFirst.filter(({ available }) => !available),
    ...rows.filter(({ locked }) => locked),
  ]
}
