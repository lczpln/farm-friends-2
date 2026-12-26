import { STALL } from '../constants/stall'
import type { StallState } from '../player/PlayerDoc'

/** A stall with nothing on it, whose owner bought nothing elsewhere either. */
export function emptyStall(): StallState {
  return {
    slots: Array.from({ length: STALL.slots }, () => null),
    profitToday: { day: 0, count: 0 },
    boughtToday: { day: 0, count: 0 },
    boughtFrom: {},
    unreadSales: [],
  }
}
