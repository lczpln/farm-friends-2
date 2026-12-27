import { DAY_MS, MINUTE_MS } from '../constants/time'
import { brazilClock, brazilDay, BRAZIL_UTC_OFFSET_MS } from '../time/brazilTime'
import { VILLAGE_CLOSE_MINUTE, VILLAGE_OPEN_MINUTE } from '../village/villageNpcs'

/** Tio Cedinho works only while the village is open (05:00 to 19:00 Brasília, #242). */
const dayStartMs = (day: number): number => day * DAY_MS - BRAZIL_UTC_OFFSET_MS
const opensAt = (day: number): number => dayStartMs(day) + VILLAGE_OPEN_MINUTE * MINUTE_MS
const closesAt = (day: number): number => dayStartMs(day) + VILLAGE_CLOSE_MINUTE * MINUTE_MS

/** Whether the work clock runs at an instant. */
export function isWorkTime(at: number): boolean {
  const day = brazilDay(at)
  return at >= opensAt(day) && at < closesAt(day)
}

/** The first instant at or after `at` when work runs. */
export function nextWorkTime(at: number): number {
  const day = brazilDay(at)
  if (at < opensAt(day)) return opensAt(day)
  if (at >= closesAt(day)) return opensAt(day + 1)
  return at
}

/**
 * When `workMs` of working time done from `startedAt` is finished: the night (19:00 to 05:00) does not count, so a 6 h
 * job started at 15:00 is ready at 07:00 the next day, and one started at night starts counting at 05:00.
 */
export function addWorkingTime(startedAt: number, workMs: number): number {
  let at = nextWorkTime(startedAt)
  let left = workMs
  for (;;) {
    const closes = closesAt(brazilDay(at))
    if (left <= closes - at) return at + left
    left -= closes - at
    at = nextWorkTime(closes)
  }
}

/** The working time between two instants (0 when `to` is not after `from`). */
export function workingTimeBetween(from: number, to: number): number {
  let at = nextWorkTime(from)
  let total = 0
  while (at < to) {
    const stop = Math.min(to, closesAt(brazilDay(at)))
    total += stop - at
    at = nextWorkTime(stop)
  }
  return total
}

/** A finishing time as it is said: the day from today (0 today, 1 tomorrow), the hour and its minutes. */
export function readyWhen(now: number, readyAt: number): { days: number; hour: number; minute: number } {
  const { day, hour, minute } = brazilClock(readyAt)
  return { days: day - brazilDay(now), hour, minute }
}
