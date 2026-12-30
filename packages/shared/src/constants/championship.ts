/** Ana's weekly fishing championship (#930; the rules are in fishing/championship.ts). */

/** The one prize, always the same: a decoration, one for each win. */
export const CHAMPIONSHIP_TROPHY = 'trofeu-de-pesca'

export const CHAMPIONSHIP = {
  /** Rows Ana's list holds, as the forest's ranking; a reader below them gets their own row under it. */
  shownRows: 20,
} as const
