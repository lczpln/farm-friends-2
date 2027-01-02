import { SHOP_TEXT } from '../constants/shop'
import { inBookOrder } from '../farm/bookOrder'
import type { BagAction, BagEntry, BagRecipe, BagView } from './BagPanel'
import { levelLock } from './bag/shopModel'

/** A recipe as the Bolsa is now. */
export interface BookRow extends BagRecipe {
  itemId: string
  level: number
  /** Its Nível is still to come: only a silhouette shows. */
  locked: boolean
  available: boolean
  /** The stars of what would come out. */
  quality: number
  /** The plank of a recipe whose Nível has come. */
  action: () => BagAction
}

export interface Book {
  icon: string
  title: string
  heading: string
  emptyTitle: string
  /** What the plank does, under a recipe whose Nível is still to come. */
  lockedLabel: (row: BookRow) => string
  rows: () => readonly BookRow[]
  notify: (text: string, icon: string) => void
}

/** A plank that only says why not. */
export function refusedPlank(label: string, tell: () => void): BagAction {
  return { label, locked: true, disabled: true, onDisabled: tell }
}

/** What a book opens on: what can be made now, first one that takes nothing with stars. */
function firstToMake(rows: readonly BookRow[]): number {
  const plain = rows.findIndex(({ available, quality }) => available && quality === 0)
  return Math.max(0, plain >= 0 ? plain : rows.findIndex(({ available }) => available))
}

/**
 * The one look of every recipe book on the farm: the oven's, the stove's and the workbench's. The same grid, page
 * gestures and receipt as the carpenter; only the final plank spends what is in the Bolsa.
 */
export function bookView({ icon, title, heading, emptyTitle, lockedLabel, rows, notify }: Book): BagView {
  // Settled as it opens: nothing moves under the finger when the Bolsa changes.
  const order = inBookOrder(rows()).map(({ itemId }) => itemId)
  const rowOf = new WeakMap<BagEntry, BookRow>()
  return {
    shop: true,
    tabIcon: icon,
    title: () => title,
    heading,
    emptyTitle,
    entries: () => {
      const now = new Map(rows().map((row) => [row.itemId, row]))
      return order.map((itemId) => {
        const row = now.get(itemId)!
        const { locked, available, quality, level } = row
        const entry = {
          itemId,
          quality: available ? quality : 0,
          qty: 1,
          label: '',
          dimmed: !available && !locked,
          ...levelLock(locked, SHOP_TEXT.plantLevel(level)),
        }
        rowOf.set(entry, row)
        return entry
      })
    },
    firstPick: (entries) => firstToMake(entries.map((entry) => rowOf.get(entry)!)),
    dealOf: () => ({ kind: 'note', words: '' }),
    recipeOf: (entry) => {
      const { summary, ingredients } = rowOf.get(entry)!
      return { summary, ingredients }
    },
    actionOf: (entry) => {
      const row = rowOf.get(entry)!
      if (!row.locked) return row.action()
      return refusedPlank(lockedLabel(row), () => notify(SHOP_TEXT.level(row.level), 'cadeado'))
    },
  }
}
