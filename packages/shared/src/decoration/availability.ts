import type { EpochMs } from '../player/PlayerDoc'
import { BRAZIL_UTC_OFFSET_MS, brazilMonth } from '../time/brazilTime'
import type { Decoration } from './catalogue'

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
