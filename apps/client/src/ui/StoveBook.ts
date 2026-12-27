import type { PlayerDoc, StoveRecipe } from '@ff2/shared'
import { stoveRecipes } from '../farm/stoveRecipes'
import type { BagView } from './BagPanel'
import { recipeBook } from './RecipeBook'

/** The recipes of the kitchen's stove (#803): a cell shows the stars the dish would have. */
export function stoveView(
  doc: PlayerDoc,
  cook: (recipe: StoveRecipe) => void,
  notify: (text: string, icon: string) => void,
): BagView {
  const lines = () =>
    stoveRecipes(doc).map((row) => ({
      ...row,
      stars: row.available ? row.quality : 0,
      missingIcon: row.missing?.icon,
      cook: () => cook(row.recipe),
    }))
  return recipeBook('stove', lines, notify)
}
