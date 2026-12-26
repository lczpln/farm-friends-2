import { countOf, itemInfo, OVEN, QUALITY_NAMES, QUALITY_TIERS, type PlayerDoc } from '@ff2/shared'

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
      ? 'Falta lenha'
      : quality >= 0
        ? undefined
        : stocks.reduce((sum, n) => sum + n, 0) >= recipe.units
          ? 'Use a mesma qualidade'
          : 'Falta ' + ingredient.toLowerCase()
    return { recipe, ingredient, have, wood, locked, quality, reason, available: !locked && !reason }
  })
}

export function firstRecipe(rows: ReturnType<typeof ovenRecipes>) {
  const ready = rows.find((row) => row.available && row.quality === 0) ?? rows.find((row) => row.available)
  return ready?.recipe ?? rows[0]!.recipe
}

const feminineIngredients = new Set<OvenRecipe['input']>([
  'batata',
  'batata-doce',
  'abobora',
  'peixe-tilapia',
  'peixe-truta',
])

/** Special ingredients are named on the final tap, before anything leaves the bag. */
export function bakeLabel({ quality, ingredient, recipe, reason }: ReturnType<typeof ovenRecipes>[number]) {
  if (reason) return reason
  if (!quality) return 'Assar'
  const adjective = feminineIngredients.has(recipe.input)
    ? ['', 'boa', 'ótima', 'perfeita'][quality]
    : QUALITY_NAMES[quality]!.toLowerCase()
  return 'Assar · ' + ingredient.toLowerCase() + ' ' + adjective
}
