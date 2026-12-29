import { DAY_MS, HOUR_MS, MINUTE_MS } from '../constants/time'
import { BRAZIL_UTC_OFFSET_MS, brazilDay } from '../time/brazilTime'

const OPENING_HOURS = [12, 19] as const
const OPEN_MS = 3 * HOUR_MS
const CHANGE_MS = 10 * MINUTE_MS
// The rising water crosses the reeds behind the farthest dock before reaching the deck.
const REACTION_MS = MINUTE_MS
export const CONSULTATION_FEE = 200

export interface BrejoTide {
  phase: 'high' | 'receding' | 'low' | 'rising'
  canEnter: boolean
  dryFraction: number
  /** End of the current or next visit window. */
  closesAtMs: number
}

/** Water clock. Supply one server timestamp for both the landscape and passability. */
export function brejoTideAt(nowMs: number): BrejoTide {
  const midnight = brazilDay(nowMs) * DAY_MS - BRAZIL_UTC_OFFSET_MS
  for (const hour of OPENING_HOURS) {
    const opensAtMs = midnight + hour * HOUR_MS
    const closesAtMs = opensAtMs + OPEN_MS
    if (nowMs >= closesAtMs) continue
    if (nowMs < opensAtMs - CHANGE_MS) return highWater(closesAtMs)
    if (nowMs < opensAtMs) {
      return { phase: 'receding', canEnter: false, dryFraction: 1 - (opensAtMs - nowMs) / CHANGE_MS, closesAtMs }
    }
    if (nowMs < closesAtMs - CHANGE_MS) return { phase: 'low', canEnter: true, dryFraction: 1, closesAtMs }
    return { phase: 'rising', canEnter: true, dryFraction: (closesAtMs - nowMs) / CHANGE_MS, closesAtMs }
  }
  return highWater(midnight + DAY_MS + OPENING_HOURS[0] * HOUR_MS + OPEN_MS)
}

function highWater(closesAtMs: number): BrejoTide {
  return { phase: 'high', canEnter: false, dryFraction: 0, closesAtMs }
}

/** The front crosses the whole walkable stretch in nine minutes at a constant speed.
 * Its first minute is spent crossing the reeds beyond the far shore. */
export function brejoFront(tide: BrejoTide, maxDistanceTiles: number): number {
  return (tide.dryFraction * CHANGE_MS * maxDistanceTiles) / (CHANGE_MS - REACTION_MS)
}

export function isBrejoFlooded(tide: BrejoTide, distanceTiles: number, maxDistanceTiles: number): boolean {
  if (!tide.canEnter) return true
  if (tide.phase === 'low') return false
  return brejoFront(tide, maxDistanceTiles) <= distanceTiles
}

export interface BrejoVisit {
  enteredAtMs: number
  distanceTiles: number
}

/** Check the original visit even if another low tide has already begun. */
export function settleBrejoVisit(visit: BrejoVisit | null, nowMs: number, maxDistanceTiles: number) {
  // Check the original closing time even if the player reconnects during another low tide.
  const rescued =
    visit !== null &&
    (nowMs >= brejoTideAt(visit.enteredAtMs).closesAtMs ||
      isBrejoFlooded(brejoTideAt(nowMs), visit.distanceTiles, maxDistanceTiles))
  return { visit: rescued ? null : visit, rescued }
}
