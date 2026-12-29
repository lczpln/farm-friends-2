/**
 * A sale price with each number of stars, side by side (Lucas 2026-12-29). The same four small cells stand on a crop's
 * card and in every table of what can have stars; a table with room for its columns shows the stars in its head.
 */
import { MAX_QUALITY } from '@ff2/shared'
import { el, icon } from '../dom'
import { number, reis } from '../format'
import { pricesByStars } from '../model/stars'
import { SALE } from '../texts'

/** Small stars in a row, the ones the Bolsa stamps on an item. */
function starMarks(count: number): HTMLElement {
  const row = el('span', { class: 'wk-selos', role: 'img', 'aria-label': SALE.stars(count) })
  for (let star = 0; star < count; star++) row.append(icon('estrela-selo', 'wk-selo'))
  return row
}

/** Each price under its stars; the one without stars is under the name of what the four are. */
const priceParts = (label: string, basePrice: number): HTMLElement[][] =>
  pricesByStars(basePrice).map((price, stars) => [
    el('small', {}, stars > 0 ? starMarks(stars) : label),
    el('strong', {}, stars > 0 ? number(price) : reis(price)),
  ])

/** The four prices on a crop's card. */
export const starStrip = (label: string, basePrice: number): HTMLElement =>
  el(
    'div',
    { class: 'wk-stats wk-stats-estrelas' },
    ...priceParts(label, basePrice).map((parts) => el('div', {}, ...parts)),
  )

/** The four prices as cells of a table's row, for the columns of `starHead`. */
export const starCells = (label: string, basePrice: number): HTMLElement[] =>
  priceParts(label, basePrice).map((parts) => el('span', { class: 'wk-por-estrela' }, ...parts))

/** A table's head with the columns of `starCells`: `label` is the one that says what things sell for. */
export const starHead = (head: readonly string[], label: string): (string | HTMLElement)[] =>
  head.flatMap((name) =>
    name === label ? [name, ...Array.from({ length: MAX_QUALITY }, (_, place) => starMarks(place + 1))] : [name],
  )
