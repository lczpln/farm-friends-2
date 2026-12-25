import { DAY_MS } from '../constants/time'
import type { EpochMs, PlayerDoc, RockMark } from '../player/PlayerDoc'
import type { WildSpot } from './wildSpots'

/** The turned earth and pebbles a broken rock leaves are grass again after this long (Lucas 2026-12-25). */
export const ROCK_MARK_MS = DAY_MS

/** A rock broke here: its mark stays for a day. The marks already gone leave the doc. */
export function addRockMark(doc: PlayerDoc, spot: WildSpot, now: EpochMs): void {
  doc.rockMarks = doc.rockMarks.filter((mark) => rockMarkAge(mark, now) < 1)
  doc.rockMarks.push({ id: spot.id, u: spot.position.x, v: spot.position.y, brokenAt: now })
}

/** How much of its day a mark has lived: 0 just broken, 1 or more once the ground is grass again. */
export function rockMarkAge(mark: RockMark, now: EpochMs): number {
  return Math.max(0, now - mark.brokenAt) / ROCK_MARK_MS
}

/** The marks as the farm's room tells them to visitors. */
export function parseRockMarks(json: string | undefined): RockMark[] {
  if (!json) return []
  try {
    const marks: unknown = JSON.parse(json)
    return Array.isArray(marks) ? (marks as RockMark[]) : []
  } catch {
    return []
  }
}
