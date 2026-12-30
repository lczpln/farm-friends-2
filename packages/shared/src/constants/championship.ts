/** Ana's weekly fishing championship (#930; the rules are in fishing/championship.ts). */

/** The one prize, always the same: a decoration, one for each win. */
export const CHAMPIONSHIP_TROPHY = 'trofeu-de-pesca'

export const CHAMPIONSHIP = {
  /** Rows Ana shows; a reader below them gets their own row under the list. */
  shownRows: 3,
  /** The words of a letter keep to its paper: a crowd tied for the first place is not named one by one. */
  namedWinners: 3,
} as const
