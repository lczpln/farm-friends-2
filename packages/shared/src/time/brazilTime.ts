import { DAY_MS, HOUR_MS, MINUTE_MS } from '../constants/time'

/**
 * Brazil (Brasília) time is fixed UTC-3: no daylight saving since 2019, so plain arithmetic replaces a timezone
 * library (the old game's dayjs timezone cost 68 µs per call).
 */
export const BRAZIL_UTC_OFFSET_MS = -3 * HOUR_MS

/** Brazil calendar day number: whole days since 1970-01-01 in Brazil time. Stable key for "today". */
export function brazilDay(epochMs: number): number {
  return Math.floor((epochMs + BRAZIL_UTC_OFFSET_MS) / DAY_MS)
}

export interface BrazilClock {
  day: number
  hour: number
  minute: number
}

/** The Brazil wall clock at an instant. Writes into `out` so a per-frame HUD clock allocates nothing. */
export function brazilClock(epochMs: number, out: BrazilClock = { day: 0, hour: 0, minute: 0 }): BrazilClock {
  const local = epochMs + BRAZIL_UTC_OFFSET_MS
  const intoDay = local - Math.floor(local / DAY_MS) * DAY_MS
  out.day = Math.floor(local / DAY_MS)
  out.hour = Math.floor(intoDay / HOUR_MS)
  out.minute = Math.floor((intoDay % HOUR_MS) / MINUTE_MS)
  return out
}
