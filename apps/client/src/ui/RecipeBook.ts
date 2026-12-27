import { formatDuration, MINUTE_MS, type DishId } from '@ff2/shared'
import { COOKING_PLACE, COOKING_TEXT, type CookingPlaceId } from '../constants/cooking'
import { SHOP_TEXT } from '../constants/shop'
import type { BagEntry, BagRecipe, BagView } from './BagPanel'
import { levelLock } from './bag/shopModel'
import { DURATION_ICON } from './duration'

/** A dish of the book, as the Bolsa is now. */
export interface RecipeLine {
  recipe: { product: DishId; level: number; minutes: number; energy: number }
  ingredients: BagRecipe['ingredients']
  locked: boolean
  available: boolean
  /** The stars of what goes in: the book opens on a dish that takes plain things. */
  quality: number
  /** The stars its cell shows. */
  stars: number
  /** The plank: what is missing, or the verb. */
  label: string
  /** The icon of what is missing. */
  missingIcon?: string
  cook: () => void
}

/** What a recipe book opens on: a dish that can be made now, first one that takes nothing with stars. */
export function firstToCook<Row extends { available: boolean; quality: number }>(rows: readonly Row[]): Row {
  return rows.find((row) => row.available && row.quality === 0) ?? rows.find((row) => row.available) ?? rows[0]!
}

/** The same grid, page gestures and receipt as the carpenter. Only the final plank spends inventory. */
export function recipeBook(
  place: CookingPlaceId,
  lines: () => readonly RecipeLine[],
  notify: (text: string, icon: string) => void,
): BagView {
  const { icon, title, verb, fuel } = COOKING_PLACE[place]
  const lineOf = new WeakMap<BagEntry, RecipeLine>()
  return {
    shop: true,
    tabIcon: icon,
    title: () => title,
    heading: COOKING_TEXT.book,
    emptyTitle: COOKING_TEXT.emptyBook,
    entries: () =>
      lines().map((line) => {
        const { recipe, locked, available, stars } = line
        const entry = {
          itemId: recipe.product,
          quality: stars,
          qty: 1,
          label: '',
          dimmed: !available && !locked,
          ...levelLock(locked, SHOP_TEXT.plantLevel(recipe.level)),
        }
        lineOf.set(entry, line)
        return entry
      }),
    firstPick: (entries) => {
      const offered = entries.map((entry) => lineOf.get(entry)!)
      return offered.indexOf(firstToCook(offered))
    },
    dealOf: () => ({ kind: 'note', words: '' }),
    recipeOf: (entry) => {
      const { recipe, ingredients } = lineOf.get(entry)!
      const time = formatDuration(recipe.minutes * MINUTE_MS)
      return {
        summary: [{ icon: 'energia' }, '+' + recipe.energy, '·', { icon: DURATION_ICON }, time],
        ingredients,
      }
    },
    actionOf: (entry) => {
      const { recipe, locked, available, label, missingIcon, cook } = lineOf.get(entry)!
      const refused = (label: string, words: string, icon: string) => ({
        label,
        locked: true,
        disabled: true,
        onDisabled: () => notify(words, icon),
      })
      if (locked) return refused(verb, SHOP_TEXT.level(recipe.level), 'cadeado')
      if (!available) return refused(label, label, missingIcon ?? fuel)
      return { label, cost: { itemId: fuel, qty: 1 }, run: cook }
    },
  }
}
