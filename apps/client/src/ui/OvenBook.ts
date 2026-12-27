import type { PlayerDoc } from '@ff2/shared'
import { bakeLabel, ovenRecipes, type OvenRecipe } from '../farm/ovenRecipes'
import type { BagView } from './BagPanel'
import { recipeBook } from './RecipeBook'

/** The recipes of the yard's oven (#263). */
export function ovenView(
  doc: PlayerDoc,
  bake: (recipe: OvenRecipe, quality: number) => void,
  notify: (text: string, icon: string) => void,
): BagView {
  const lines = () =>
    ovenRecipes(doc).map((row) => {
      const { recipe, ingredient, have, wood, quality } = row
      return {
        ...row,
        ingredients: [{ itemId: recipe.input, name: ingredient, have, need: recipe.units }] as const,
        // The plank names the stars that go in; the cells stay plain.
        stars: 0,
        label: bakeLabel(row),
        missingIcon: wood ? recipe.input : undefined,
        cook: () => bake(recipe, quality),
      }
    })
  return recipeBook('oven', lines, notify)
}
