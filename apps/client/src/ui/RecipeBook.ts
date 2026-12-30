import { formatDuration, hasFreePlace, MINUTE_MS, type PlayerDoc } from '@ff2/shared'
import { COOKING_PLACE, COOKING_TEXT, type CookingPlaceId, type RecipeOf } from '../constants/cooking'
import { QUEUE_TEXT } from '../constants/cookingQueue'
import { SHOP_TEXT } from '../constants/shop'
import { inBookOrder, recipeRows, type RecipeRow } from '../farm/recipeRows'
import type { BagEntry, BagPoint, BagView } from './BagPanel'
import { levelLock } from './bag/shopModel'
import { DURATION_ICON } from './duration'

/** What a recipe book opens on: a dish that can be made now, first one that takes nothing with stars. */
function firstToCook<Row extends { available: boolean; quality: number }>(rows: readonly Row[]): Row {
  return rows.find((row) => row.available && row.quality === 0) ?? rows.find((row) => row.available) ?? rows[0]!
}

/**
 * The recipes of the yard's oven (#263) and of the kitchen's stove (#803): the same grid, page gestures and receipt as
 * the carpenter, and a cell shows the stars the dish would have. Only the final plank spends inventory.
 */
export function recipeBook<Place extends CookingPlaceId>(
  place: Place,
  doc: PlayerDoc,
  cook: (recipe: RecipeOf<Place>, from: BagPoint) => void,
  isCooking: () => boolean,
  notify: (text: string, icon: string) => void,
): BagView {
  const { icon, title, verb, fuel } = COOKING_PLACE[place]
  // Settled as it opens: no dish moves under the finger when the Bolsa changes.
  const order = inBookOrder(recipeRows(place, doc)).map(({ recipe }) => recipe)
  const rowOf = new WeakMap<BagEntry, RecipeRow<Place>>()
  return {
    shop: true,
    tabIcon: icon,
    title: () => title,
    heading: COOKING_TEXT.book,
    emptyTitle: COOKING_TEXT.emptyBook,
    entries: () => {
      const rows = new Map(recipeRows(place, doc).map((row) => [row.recipe, row]))
      return order.map((recipe) => {
        const row = rows.get(recipe)!
        const { locked, available, quality } = row
        const entry = {
          itemId: recipe.product,
          quality: available ? quality : 0,
          qty: 1,
          label: '',
          dimmed: !available && !locked,
          ...levelLock(locked, SHOP_TEXT.plantLevel(recipe.level)),
        }
        rowOf.set(entry, row)
        return entry
      })
    },
    firstPick: (entries) => {
      const offered = entries.map((entry) => rowOf.get(entry)!)
      return offered.indexOf(firstToCook(offered))
    },
    dealOf: () => ({ kind: 'note', words: '' }),
    recipeOf: (entry) => {
      const { recipe, ingredients } = rowOf.get(entry)!
      const time = formatDuration(recipe.minutes * MINUTE_MS)
      return {
        summary: [{ icon: 'energia' }, '+' + recipe.energy, '·', { icon: DURATION_ICON }, time],
        ingredients,
      }
    },
    actionOf: (entry) => {
      const { recipe, locked, available, label, note, cost, missing } = rowOf.get(entry)!
      const refused = (label: string, words: string, icon: string) => ({
        label,
        locked: true,
        disabled: true,
        onDisabled: () => notify(words, icon),
      })
      if (locked)
        return refused(recipe.lenha > 0 ? verb : COOKING_TEXT.noFire, SHOP_TEXT.level(recipe.level), 'cadeado')
      if (!hasFreePlace(doc, place))
        return { label: QUEUE_TEXT.full, disabled: true, onDisabled: () => notify(QUEUE_TEXT.full, icon) }
      if (!available) return refused(label, label, missing?.icon ?? fuel)
      return { label: isCooking() ? QUEUE_TEXT.add : label, note, cost, run: (_qty, from) => cook(recipe, from) }
    },
  }
}
