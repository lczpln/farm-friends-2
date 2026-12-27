import { crystalOf, type MapPiece } from '@ff2/shared'
import { CRYSTAL_KEY, CRYSTAL_NOTES } from '../constants/mine'

/** A crystal's place across the screen (iso: it grows with u and falls with v). */
const acrossScreen = ({ position }: MapPiece): number => position.x - position.y

/**
 * The note of each crystal of a floor (semitones off its sound, by piece id): the notes go up from one crystal to the
 * next on its right, and start again.
 */
export function crystalNotes(pieces: readonly MapPiece[]): Map<number, number> {
  const crystals = pieces.flatMap((piece) => {
    const kind = crystalOf(piece)
    return kind ? [{ piece, kind }] : []
  })
  crystals.sort((a, b) => acrossScreen(a.piece) - acrossScreen(b.piece))
  return new Map(
    crystals.map(({ piece, kind }, i) => [piece.id, CRYSTAL_KEY[kind.gem] + CRYSTAL_NOTES[i % CRYSTAL_NOTES.length]!]),
  )
}
