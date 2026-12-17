import { HOUR_MS } from '../constants/time'
import { BRAZIL_UTC_OFFSET_MS } from '../time'
import type { WeatherCalendar } from './weatherTypes'

/** The game hour an instant falls in: whole hours since 1970-01-01 00:00 Brasília. The weather steps once per such hour. */
export function weatherHourOf(epochMs: number): number {
  return Math.floor((epochMs + BRAZIL_UTC_OFFSET_MS) / HOUR_MS)
}

/** The first instant of a game hour. */
export function weatherHourStart(hour: number): number {
  return hour * HOUR_MS - BRAZIL_UTC_OFFSET_MS
}

const HOURS_PER_DAY = 24
const MS_PER_DAY = HOURS_PER_DAY * HOUR_MS

/** The real calendar of a game hour: the day of the real year (so the seasons are the real southern ones) and the Brasília hour. */
export function weatherCalendarOf(hour: number): WeatherCalendar {
  const dayNumber = Math.floor(hour / HOURS_PER_DAY)
  const yearStart = Date.UTC(new Date(dayNumber * MS_PER_DAY).getUTCFullYear(), 0, 1)
  return { day: dayNumber - Math.floor(yearStart / MS_PER_DAY), hour: hour - dayNumber * HOURS_PER_DAY }
}
