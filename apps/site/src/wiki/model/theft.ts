/** Theft between friends and the guard dog, read from the theft rules and the doghouse repair. */
import { DOG_NAME_MAX_LENGTH, GARDEN_START, REPAIRS, SECOND_MS, THEFT } from '@ff2/shared'

const startPlots = GARDEN_START.cols * GARDEN_START.rows

export const theftFacts = {
  ...THEFT,
  takeSeconds: THEFT.takeMs / SECOND_MS,
  /** A worked example of a farm's ceiling: the starting garden. */
  startPlots,
  startLimit: Math.floor(startPlots * THEFT.victimShare),
  doghouse: REPAIRS.casinha[0]!,
  dogNameLetters: DOG_NAME_MAX_LENGTH,
} as const
