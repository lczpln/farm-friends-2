import { DAY_MS, HOUR_MS } from '../constants/time'
import type { EpochMs } from '../player/PlayerDoc'
import { BRAZIL_UTC_OFFSET_MS, brazilClock, brazilDayFrom } from '../time/brazilTime'

/**
 * When a phone may hear of the mail (Brasília hours, Lucas 2026-12-27): what comes by night is told in the morning.
 * Other news, as a theft, comes at any hour.
 */
export const ALERT_HOURS = { from: 8, until: 22 } as const

/** How long the phone stays quiet each night. */
export const QUIET_NIGHT_MS = DAY_MS - (ALERT_HOURS.until - ALERT_HOURS.from) * HOUR_MS

export function isAlertHour(now: EpochMs): boolean {
  const { hour } = brazilClock(now)
  return hour >= ALERT_HOURS.from && hour < ALERT_HOURS.until
}

/** The last time the quiet hours ended. */
export function lastAlertMorning(now: EpochMs): EpochMs {
  const { from } = ALERT_HOURS
  return brazilDayFrom(from, now) * DAY_MS - BRAZIL_UTC_OFFSET_MS + from * HOUR_MS
}
