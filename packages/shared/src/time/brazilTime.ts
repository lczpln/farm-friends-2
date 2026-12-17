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

/** A Brazil day that turns at `hour` instead of midnight (the village bell at 05:00 turns the mine and the orders). */
export function brazilDayFrom(hour: number, epochMs: number): number {
  return brazilDay(epochMs - hour * HOUR_MS)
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

/** Calendar month in Brazil time, 1 = January (seasons follow the real calendar). */
export function brazilMonth(epochMs: number): number {
  return new Date(epochMs + BRAZIL_UTC_OFFSET_MS).getUTCMonth() + 1
}

/** The instant the next Brazil calendar month starts (midnight of its 1st day, UTC-3). */
export function nextBrazilMonthStart(epochMs: number): number {
  const local = new Date(epochMs + BRAZIL_UTC_OFFSET_MS)
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1) - BRAZIL_UTC_OFFSET_MS
}

/** Day runs from DAY_START_HOUR to NIGHT_START_HOUR, Brasília time (music, night fish). */
export const DAY_START_HOUR = 6
export const NIGHT_START_HOUR = 18

const nightClock: BrazilClock = { day: 0, hour: 0, minute: 0 }

/** Whether it is night in Brazil at an instant. */
export function isBrazilNight(epochMs: number): boolean {
  return isNightHour(brazilClock(epochMs, nightClock).hour)
}

/** Whether a Brasília wall-clock hour (0-23) is night. */
export function isNightHour(hour: number): boolean {
  return hour < DAY_START_HOUR || hour >= NIGHT_START_HOUR
}
