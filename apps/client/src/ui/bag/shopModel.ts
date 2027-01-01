import type { CropSheet } from '@ff2/shared'
import { SEED_FACT_TEXT } from '../../constants/seedTear'
import { COIN_ICON } from '../../constants/ui'
import { formatReis } from '../formatReis'
import type { BagAction, BagEntry, BagLine, BagRecipe, BagView, PriceChoice } from '../BagPanel'
import { dealTotal, isTagged, type Deal } from './footerDeal'
import { ROOMY, type ReceiptFit } from './receiptFit'

/** Only a level gate can conceal an offer. Ordinary locks, repairs and missing resources stay visible. */
export function levelLock(locked: boolean, hint: string) {
  return { locked, mystery: locked ? hint : undefined }
}

/** Flatten families into pages so dragging and the arrows have exactly the same stops. */
export function shopPages(view: BagView, size: number) {
  const list = view.entries()
  const groups = view.families?.length ? view.families : [undefined]
  return groups.flatMap((family) => {
    const entries = family ? list.filter((e) => e.family === family) : list
    const slots = Math.max(entries.length, view.slots?.() ?? 0)
    const count = Math.max(1, Math.ceil(slots / size))
    return Array.from({ length: count }, (_, index) => ({
      heading: family
        ? count === 1
          ? family
          : family + ' ' + (index + 1) + '/' + count
        : count > 1
          ? 'Página ' + (index + 1) + ' de ' + count
          : (view.heading ?? ''),
      entries: entries.slice(index * size, (index + 1) * size),
      /** Cells of this page in a view with its own number of slots; else the grid is filled up. */
      slots: view.slots ? Math.min(size, slots - index * size) : undefined,
    }))
  })
}

export function quantityFor(action: BagAction | undefined, previous?: number) {
  const max = Math.max(1, action?.max ?? 1)
  return Math.max(1, Math.min(max, previous ?? (action?.startMax ? max : 1)))
}

/** The price to show: the one picked, held inside the action's band; undefined when it has none to pick. */
export function priceFor(action: BagAction | undefined, previous?: number): number | undefined {
  const choice = action?.price
  return choice && Math.max(choice.min, Math.min(choice.max, previous ?? choice.start))
}

/** One press of the price's minus or plus: to the next round step, and never out of the band. */
export function steppedPrice({ min, max, step }: PriceChoice, price: number, dir: -1 | 1): number {
  const next = dir > 0 ? (Math.floor(price / step) + 1) * step : (Math.ceil(price / step) - 1) * step
  return Math.max(min, Math.min(max, next))
}

export const holdDelay = (steps: number) => (steps === 0 ? 370 : steps < 5 ? 135 : steps < 11 ? 78 : 42)

/** The consumer supplies custom transfer/material rows. Standard transactions always show both monetary amounts. */
export function shopDetails(
  view: BagView,
  entry: BagEntry,
  qty: number,
  deal: Deal,
  fit: ReceiptFit = ROOMY,
): readonly BagLine[] {
  if (entry.mystery) return [[entry.mystery]]
  if (view.detailsOf) {
    const custom = view.detailsOf(entry, qty)
    if (custom) return custom
  }
  const desc = view.descriptionOf?.(entry)
  const rows: BagLine[] = desc ? [typeof desc === 'string' ? [desc] : desc] : []
  const coin = { icon: COIN_ICON }
  switch (deal.kind) {
    case 'price':
      // The reputation tag hangs where this row's coin would be; a player with a discount or a bonus never has it, so that no row
      // moves as the tag shows up under the finger pressing plus.
      if (fit.spaced) rows.push([deal.qty + ' × ' + formatReis(deal.unit), ...(isTagged(deal) ? [] : [coin])])
      else rows.push([String(deal.qty), '×', formatReis(deal.unit)])
      // The full total is struck, with what is paid beside it (Lucas), for a discount and a better sale alike.
      if (deal.perk && deal.total !== undefined)
        rows.push([
          ...(fit.worded ? ['Total'] : []),
          { struck: formatReis(deal.qty * deal.unit) },
          formatReis(deal.total),
          coin,
        ])
      else rows.push([(fit.worded ? 'Total ' : '') + formatReis(dealTotal(deal)), coin])
      break
    case 'locked':
      rows.push([formatReis(deal.amount), coin])
      break
    case 'makes':
      rows.push([deal.give + ' → ' + deal.get + ' ' + deal.words])
      break
    case 'note':
      if (deal.words !== desc) rows.push([deal.words])
      break
  }
  return rows
}

/** What one harvest of a crop gives, in words: the same on the Bolsa's rows and behind the "i" (Lucas 2026-12-28). */
export function harvestWords({ sellPrice, units, xp }: CropSheet): { reis: string; xp: string } {
  const { harvest } = SEED_FACT_TEXT
  return { reis: harvest.reis(formatReis(sellPrice * units)), xp: harvest.xp(xp) }
}

/**
 * What the receipt shows for a selection: the seed card when the view offers one, and the rows. A shop's seed (`price`)
 * keeps its quote beside and under the card (#648), the Bolsa's says what a harvest gives. A level-gated mystery never
 * shows a card.
 */
export function receiptOf(
  view: BagView,
  entry: BagEntry | undefined,
  qty: number,
  deal: Deal | undefined,
  fitOf: (quoted: boolean) => ReceiptFit = () => ROOMY,
): { crop?: CropSheet; recipe?: BagRecipe; lines: readonly BagLine[] } {
  if (entry && !entry.mystery && view.recipeOf) return { recipe: view.recipeOf(entry), lines: [] }
  const crop = entry && !entry.mystery ? view.cropOfSeed?.(entry.itemId) : undefined
  const quoted = !!crop && deal?.kind === 'price'
  if (crop && !quoted) {
    const { reis, xp } = harvestWords(crop)
    return { crop, lines: [[reis, { icon: COIN_ICON }], [xp]] }
  }
  return { crop, lines: entry && deal ? shopDetails(view, entry, qty, deal, fitOf(quoted)) : [] }
}
