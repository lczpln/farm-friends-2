import { dishOf, type CookingDish, type CookingStep, type DishId, type EpochMs, type PlayerDoc } from '@ff2/shared'
import { COOKING_TEXT, type CookingPlaceId } from '../constants/cooking'
import { COOKING_TAB, QUEUE_GROWTH_ICON, QUEUE_TEXT } from '../constants/cookingQueue'
import { SHOP_TEXT } from '../constants/shop'
import { COIN_ICON } from '../constants/ui'
import { queueRows, type QueueRow } from '../farm/queueRows'
import type { BagAction, BagEntry, BagLine, BagPoint, BagView } from './BagPanel'
import type { SheetStage } from './bag/SheetStage'
import { DURATION_ICON, waitWords } from './duration'
import { formatReis } from './formatReis'

type DishRow = Extract<QueueRow, { kind: 'dish' }>

export interface QueuePageParts {
  doc: PlayerDoc
  now: () => EpochMs
  list: SheetStage
  take: (dish: CookingDish<DishId>, from: BagPoint) => void
  grow: (step: CookingStep, from: BagPoint) => void
  /** A dish that is not done was asked for. */
  notYet: (dish: CookingDish<DishId>) => void
  /** The next places cost more than the purse holds. */
  short: () => void
}

/** The queue of a place that cooks, the second tab of its recipe book: what is in it, and the places still to buy. */
export function queuePage(place: CookingPlaceId, parts: QueuePageParts): BagView {
  const { doc, now, list } = parts
  const rowOf = new WeakMap<BagEntry, QueueRow>()
  const rows = () => queueRows(doc, place, now())
  const dishes = () => rows().filter((row): row is DishRow => row.kind === 'dish')
  const places = () => rows().filter(({ kind }) => kind !== 'more').length
  return {
    shop: true,
    stage: list,
    tabIcon: DURATION_ICON,
    title: () => QUEUE_TEXT.title,
    closedTitle: () => QUEUE_TEXT.count(dishes().length, places()),
    hasReady: () => dishes().some(({ state }) => state === 'ready'),
    keepTitle: true,
    get heading() {
      return QUEUE_TEXT.taken(dishes().length, places())
    },
    emptyTitle: QUEUE_TEXT.empty,
    entries: () =>
      rows().map((row, i) => {
        const entry = entryOf(row, i)
        rowOf.set(entry, row)
        return entry
      }),
    firstPick: (entries) => {
      const shown = entries.map((entry) => rowOf.get(entry)!)
      const dish = shown.findIndex(({ kind }) => kind === 'dish')
      // The oldest dish is the first one done.
      return dish >= 0 ? dish : shown.findIndex(({ kind }) => kind === 'more')
    },
    nameOf: (entry) => {
      const row = rowOf.get(entry)!
      return row.kind === 'more' ? QUEUE_TEXT.more(row.more) : undefined
    },
    dealOf: () => ({ kind: 'note', words: '' }),
    detailsOf: (entry) => linesOf(rowOf.get(entry)!, now()),
    actionOf: (entry) => actionOf(rowOf.get(entry)!, parts),
  }
}

/** A dish is known by when it starts, so the choice follows it as the ones before it are taken. */
function entryOf(row: QueueRow, index: number): BagEntry {
  const blank = { quality: 0, qty: 1, label: '' }
  if (row.kind === 'dish')
    return { ...blank, itemId: row.dish.product, quality: row.dish.quality, slot: row.dish.startedAt }
  if (row.kind === 'more') return { ...blank, itemId: QUEUE_GROWTH_ICON }
  return { ...blank, itemId: '', slot: index, opensTab: COOKING_TAB.recipes }
}

function linesOf(row: QueueRow, now: EpochMs): readonly BagLine[] | undefined {
  if (row.kind === 'free') return undefined
  if (row.kind === 'more')
    return [[QUEUE_TEXT.grown(row.step.places)], [{ icon: COIN_ICON }, formatReis(row.step.price)]]
  const { product, readyAt } = row.dish
  const { energy, lenha } = dishOf(product)!
  if (row.state === 'ready') return [[QUEUE_TEXT.ready], [{ icon: 'energia' }, `+${energy}`]]
  const cooking = lenha > 0 ? QUEUE_TEXT.onFire : QUEUE_TEXT.beingMade
  return [[row.state === 'cooking' ? cooking : QUEUE_TEXT.waiting], [{ icon: DURATION_ICON }, waitWords(readyAt - now)]]
}

function actionOf(row: QueueRow, { doc, take, grow, notYet, short }: QueuePageParts): BagAction | undefined {
  if (row.kind === 'free') return undefined
  if (row.kind === 'dish') {
    const { dish, state } = row
    if (state !== 'ready') return { label: COOKING_TEXT.take, disabled: true, onDisabled: () => notYet(dish) }
    return { label: COOKING_TEXT.take, run: (_qty, from) => take(dish, from) }
  }
  const { step, locked } = row
  if (locked) return { label: SHOP_TEXT.plantLevel(step.level), locked: true, disabled: true }
  const missing = step.price - doc.wallet.reis
  if (missing > 0) return { label: SHOP_TEXT.missing(formatReis(missing)), disabled: true, onDisabled: short }
  return { label: QUEUE_TEXT.grow, run: (_qty, from) => grow(step, from) }
}
