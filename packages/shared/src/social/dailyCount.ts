import type { DailyCount, EpochMs } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'

/** A daily count as it stands today (0 when it was last counted on another day). */
export function countToday(count: DailyCount, now: EpochMs): number {
  return count.day === brazilDay(now) ? count.count : 0
}

/** Adds to today's count (starting again on a new Brasília day). */
export function countToward(count: DailyCount, now: EpochMs, amount = 1): void {
  const day = brazilDay(now)
  if (count.day !== day) {
    count.day = day
    count.count = 0
  }
  count.count += amount
}
