import { RARE_ID } from '../constants/rares'
import { isRareId, mayHaveAnother } from '../decoration/rares'
import type { PlayerDoc } from '../player/PlayerDoc'
import type { SpotId } from './catalogue'

/** Something a landed fish brings with it. */
export interface CatchPrize {
  itemId: string
  /** It comes with one landed fish in this many. */
  oneIn: number
  /** The only waters it comes from; any water when absent. */
  spots?: readonly SpotId[]
}

/**
 * Everything fishing gives besides the fish, in one place (Lucas 2026-12-29). A new prize is one more line here: the
 * server draws it as the line is cast, it comes with the fish, and the screen and the wiki read it from this table.
 */
export const CATCH_PRIZES: readonly CatchPrize[] = [
  { itemId: RARE_ID.chime, oneIn: 80 },
  { itemId: RARE_ID.figurehead, oneIn: 400, spots: ['estrada', 'brejo'] },
]

/** What the fish on the line brings if it lands, by a uniform roll: at most one prize, each at its own odds. */
export function drawCatchPrize(spot: SpotId, roll: number, prizes = CATCH_PRIZES): string | undefined {
  let below = 0
  for (const { itemId, oneIn, spots } of prizes) {
    if (spots && !spots.includes(spot)) continue
    below += 1 / oneIn
    if (roll < below) return itemId
  }
  return undefined
}

/** Whether the prize still goes to this player: the rare ones stop at `RARE_MOST`. */
export function takesPrize(doc: PlayerDoc, itemId: string): boolean {
  return !isRareId(itemId) || mayHaveAnother(doc, itemId)
}
