import { RIDE_PACE } from '../constants/horses'

/**
 * The share of its full speed a horse goes at, this long after it set off and with this much of its way left (Infinity
 * when led by the keys): it picks up at the start and slows down as it gets there.
 */
export function ridePace(movingMs: number, tilesLeft: number): number {
  const { from, gainMs, slowsWithinTiles, slowest } = RIDE_PACE
  const setsOff = from + (1 - from) * Math.min(1, movingMs / gainMs)
  const arrives = Math.max(slowest, Math.min(1, tilesLeft / slowsWithinTiles))
  return Math.min(setsOff, arrives)
}
