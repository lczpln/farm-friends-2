import { DECORATION_SALE } from '../constants/decorationSale'
import { LANTERN_REIS, RARE_ID } from '../constants/rares'
import type { Decoration } from './catalogue'

/** What Danilo pays for one (Lucas 2026-12-31). The gate's stall never takes any: a trophy there would be no win. */
export function decorationSellPrice({ id, reis }: Pick<Decoration, 'id' | 'reis'>): number {
  const paid = id === RARE_ID.lantern ? LANTERN_REIS : reis
  return paid > 0 ? Math.floor(paid * DECORATION_SALE.shareOfPrice) : DECORATION_SALE.notBought
}
