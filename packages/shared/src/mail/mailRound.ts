import { DAY_MS, MINUTE_MS } from '../constants/time'
import type { EpochMs } from '../player/PlayerDoc'
import { BRAZIL_UTC_OFFSET_MS, brazilDay } from '../time/brazilTime'
import { VILLAGE_OPEN_MINUTE } from '../village/villageNpcs'
import { parcelDay } from './parcelDay'

/** The last time letters came by the clock: the NPCs' news at midnight, what was ordered as the village opens. */
export function lastMailRound(now: EpochMs): EpochMs {
  const midnight = brazilDay(now) * DAY_MS
  const opening = parcelDay(now) * DAY_MS + VILLAGE_OPEN_MINUTE * MINUTE_MS
  return Math.max(midnight, opening) - BRAZIL_UTC_OFFSET_MS
}
