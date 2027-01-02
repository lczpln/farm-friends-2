import { formatDuration, hasFreePlace, MINUTE_MS, type PlayerDoc } from '@ff2/shared'
import { COOKING_PLACE, COOKING_TEXT, type CookingPlaceId, type RecipeOf } from '../constants/cooking'
import { QUEUE_TEXT } from '../constants/cookingQueue'
import { recipeRows, type RecipeRow } from '../farm/recipeRows'
import type { BagAction, BagPoint, BagView } from './BagPanel'
import { bookView, refusedPlank } from './bookView'
import { DURATION_ICON } from './duration'

/**
 * The recipes of the yard's oven (#263) and of the kitchen's stove (#803). A cell shows the stars the dish would have,
 * and the plank the lenha it burns.
 */
export function recipeBook<Place extends CookingPlaceId>(
  place: Place,
  doc: PlayerDoc,
  cook: (recipe: RecipeOf<Place>, from: BagPoint) => void,
  isCooking: () => boolean,
  notify: (text: string, icon: string) => void,
): BagView {
  const { icon, title, verb, fuel } = COOKING_PLACE[place]
  const verbOf = (lenha: number) => (lenha > 0 ? verb : COOKING_TEXT.noFire)
  const plankOf = ({ recipe, available, label, note, cost, missing }: RecipeRow<Place>): BagAction => {
    if (!hasFreePlace(doc, place))
      return { label: QUEUE_TEXT.full, disabled: true, onDisabled: () => notify(QUEUE_TEXT.full, icon) }
    if (!available) return refusedPlank(label, () => notify(label, missing?.icon ?? fuel))
    return { label: isCooking() ? QUEUE_TEXT.add : label, note, cost, run: (_qty, from) => cook(recipe, from) }
  }
  const lenhaOf = new Map<string, number>(COOKING_PLACE[place].recipes.map(({ product, lenha }) => [product, lenha]))
  return bookView({
    icon,
    title,
    heading: COOKING_TEXT.book,
    emptyTitle: COOKING_TEXT.emptyBook,
    lockedLabel: ({ itemId }) => verbOf(lenhaOf.get(itemId)!),
    rows: () =>
      recipeRows(place, doc).map((row) => {
        const { product, level, energy, minutes } = row.recipe
        const time = formatDuration(minutes * MINUTE_MS)
        return {
          ...row,
          itemId: product,
          level,
          summary: [{ icon: 'energia' }, '+' + energy, '·', { icon: DURATION_ICON }, time],
          action: () => plankOf(row),
        }
      }),
    notify,
  })
}
