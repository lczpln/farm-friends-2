import type { EpochMs } from '../player/PlayerDoc'
import { BRAZIL_UTC_OFFSET_MS, brazilDay, brazilMonth } from '../time/brazilTime'
import { DECORATION, type Decoration } from './catalogue'

/** Shop windows turn at Brasília midnight. They never restrict pieces the player already owns. */
export function isDecorationInSeason(piece: Decoration, now: EpochMs): boolean {
  if (!piece.season) return true
  const month = brazilMonth(now)
  switch (piece.season) {
    case 'natal':
      return month === 12 || (month === 1 && new Date(now + BRAZIL_UTC_OFFSET_MS).getUTCDate() <= 6)
    case 'festa-junina':
      return month === 6 || month === 7
    case 'carnaval':
      return month === 2
  }
}

/** Pieces above the buyer's Nível still appear in the shop with a lock. */
export function isDecorationAtCarpentry(piece: Decoration, now: EpochMs): boolean {
  return !piece.fairOnly && isDecorationInSeason(piece, now)
}

/** First Monday of the rotation, midnight in Brasília. */
export const FAIR_START = Date.parse('2026-12-21T00:00:00-03:00')
const FAIR_PIECES = DECORATION.filter((piece) => piece.fairOnly)
export function fairPieceOf(now: EpochMs): Decoration {
  const week = Math.floor((brazilDay(now) - brazilDay(FAIR_START)) / 7)
  const count = FAIR_PIECES.length
  return FAIR_PIECES[((week % count) + count) % count]!
}
