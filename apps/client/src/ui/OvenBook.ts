import { formatDuration, MINUTE_MS, OVEN, type PlayerDoc } from '@ff2/shared'
import { SHOP_TEXT } from '../constants/shop'
import { bakeLabel, firstRecipe, ovenRecipes, type OvenRecipe } from '../farm/ovenRecipes'
import type { BagEntry, BagView } from './BagPanel'
import { levelLock } from './bag/shopModel'
import { DURATION_ICON } from './duration'

/** The same grid, page gestures and receipt as the carpenter. Only the final plank spends inventory. */
export function ovenView(
  doc: PlayerDoc,
  bake: (recipe: OvenRecipe, quality: number) => void,
  notify: (text: string, icon: string) => void,
): BagView {
  const rows = new WeakMap<BagEntry, ReturnType<typeof ovenRecipes>[number]>()
  return {
    shop: true,
    tabIcon: 'forno',
    title: () => 'Forno a lenha',
    heading: 'Receitas',
    emptyTitle: 'Sem receitas',
    entries: () => {
      return ovenRecipes(doc).map((row) => {
        const { recipe, locked, reason } = row
        const entry = {
          itemId: recipe.product,
          quality: 0,
          qty: 1,
          label: '',
          dimmed: !!reason && !locked,
          ...levelLock(locked, SHOP_TEXT.plantLevel(recipe.level)),
        }
        rows.set(entry, row)
        return entry
      })
    },
    firstPick: (entries) => {
      const choice = firstRecipe(entries.map((entry) => rows.get(entry)!))
      return entries.findIndex((entry) => entry.itemId === choice.product)
    },
    dealOf: () => ({ kind: 'note', words: '' }),
    recipeOf: (entry) => {
      const { recipe, ingredient, have } = rows.get(entry)!
      return {
        summary: [
          { icon: 'energia' },
          '+' + recipe.energy,
          '·',
          { icon: DURATION_ICON },
          formatDuration(recipe.minutes * MINUTE_MS),
        ],
        ingredients: [{ itemId: recipe.input, name: ingredient, have, need: recipe.units }],
      }
    },
    actionOf: (entry) => {
      const row = rows.get(entry)!
      const { recipe, quality, locked, reason, wood } = row
      if (locked)
        return {
          label: 'Assar',
          locked: true,
          disabled: true,
          onDisabled: () => notify(SHOP_TEXT.level(recipe.level), 'cadeado'),
        }
      if (reason)
        return {
          label: bakeLabel(row),
          locked: true,
          disabled: true,
          onDisabled: () => notify(reason, wood ? recipe.input : OVEN.fuel),
        }
      return { label: bakeLabel(row), cost: { itemId: OVEN.fuel, qty: 1 }, run: () => bake(recipe, quality) }
    },
  }
}
