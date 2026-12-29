import { fairTurn, isSeasonOn } from '../calendar/gameCalendar'
import type { EpochMs } from '../player/PlayerDoc'
import { DECORATION, type Decoration } from './catalogue'

/** Shop windows follow the game's calendar. They never restrict pieces the player already owns. */
export function isDecorationInSeason(piece: Decoration, now: EpochMs): boolean {
  return !piece.season || isSeasonOn(piece.season, now)
}

/** What the carpentry sells at some time of the year: neither the fair's pieces nor the rare ones. */
export function isMadeByCedinho(piece: Decoration): boolean {
  return !piece.fairOnly && !piece.isRare
}

/** Pieces above the buyer's Nível still appear in the shop with a lock. */
export function isDecorationAtCarpentry(piece: Decoration, now: EpochMs): boolean {
  return isMadeByCedinho(piece) && isDecorationInSeason(piece, now)
}

const FAIR_PIECES = DECORATION.filter((piece) => piece.fairOnly)
export function fairPieceOf(now: EpochMs): Decoration {
  const count = FAIR_PIECES.length
  return FAIR_PIECES[((fairTurn(now) % count) + count) % count]!
}
