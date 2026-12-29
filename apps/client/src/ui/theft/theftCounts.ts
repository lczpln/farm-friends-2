import { COUNT_LIMIT, type CountLimit } from '../../constants/countDisc'
import { THEFT_TEXT } from '../../constants/theft'
import type { CountRow, CountSheet } from '../hud/CountPanel'
import { countToday, farmTheftsToday, THEFT, victimDayLimit, type EpochMs, type PlayerDoc } from '@ff2/shared'

/** The day's theft counts for the farm on screen (#651). `here` is what the player took on the visited farm. */
export interface TheftCounts {
  visiting: boolean
  today: number
  here: number
  suffered: number
  ceiling: number
}

/** What a farm view knows about the farm on screen when it is a friend's. */
export interface VisitedFarm {
  suffered: number
  ceiling: number
}

/** Null under the level thefts open. */
export function theftCounts(doc: PlayerDoc, now: EpochMs, visited: VisitedFarm | null): TheftCounts | null {
  if (doc.progress.level < THEFT.minLevel) return null
  const today = countToday(doc.steal.takenToday, now)
  if (!visited) {
    const suffered = countToday(doc.steal.lostToday, now)
    return { visiting: false, today, here: 0, suffered, ceiling: victimDayLimit(doc) }
  }
  const ownerId = doc.steal.visit?.ownerId
  const here = ownerId ? farmTheftsToday(doc, ownerId, now) : 0
  return { visiting: true, today, here, ...visited }
}

const row = (label: string, used: number, most: number, reached: CountLimit = COUNT_LIMIT.blocked): CountRow => ({
  label,
  used,
  most,
  limit: used >= most ? reached : null,
})

/** The counts that matter on the farm on screen, what holds right there first. On the player's own, a full count means nobody can take more today. */
export function theftRows({ visiting, today, here, suffered, ceiling }: TheftCounts): CountRow[] {
  return visiting
    ? [
        row(THEFT_TEXT.yourHere, here, THEFT.perThiefFarmDay),
        row(THEFT_TEXT.everyoneHere, suffered, ceiling),
        row(THEFT_TEXT.yourDay, today, THEFT.perThiefDay),
      ]
    : [
        row(THEFT_TEXT.takenFromYou, suffered, ceiling, COUNT_LIMIT.safe),
        row(THEFT_TEXT.youTook, today, THEFT.perThiefDay),
      ]
}

/**
 * What the thief disc says at a glance: `blocked` when the visitor can take nothing more here, whichever limit ended
 * it, and `safe` when the player's own farm lost all it may lose today.
 */
export function theftLimit(counts: TheftCounts): CountLimit | null {
  const [first, ...others] = theftRows(counts)
  if (!counts.visiting) return first!.limit
  return [first!, ...others].find((line) => line.limit)?.limit ?? null
}

/** The panel's last line: what the padlock means, the widest limit first, or when the counts start over. */
export function theftFooter({ visiting, today, here, suffered, ceiling }: TheftCounts): string {
  const text = THEFT_TEXT.footer
  if (!visiting && suffered >= ceiling) return text.protected
  if (today >= THEFT.perThiefDay) return text.dayFull
  if (visiting && suffered >= ceiling) return text.farmFull
  if (visiting && here >= THEFT.perThiefFarmDay) return text.hereFull
  return text.startsOver
}

/** What the thief disc says: the limit reached, or what was taken today on the farm on screen. */
export const theftSays = (counts: TheftCounts): CountLimit | number =>
  theftLimit(counts) ?? (counts.visiting ? counts.here : counts.suffered)

export const theftSheet = (counts: TheftCounts): CountSheet => ({
  rows: theftRows(counts),
  footer: theftFooter(counts),
})
