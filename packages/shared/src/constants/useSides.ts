/**
 * The four sides of a piece, by where they face on the screen. On the ground u grows down-right and v down-left, and a
 * piece has no other facing: another direction is another frame.
 */
export const PIECE_SIDE = {
  downRight: 'downRight',
  downLeft: 'downLeft',
  upLeft: 'upLeft',
  upRight: 'upRight',
} as const
export type PieceSide = (typeof PIECE_SIDE)[keyof typeof PIECE_SIDE]

/**
 * The sides a piece is used from, by atlas frame (Lucas 2026-12-25), for what looks wrong used from any other: a board
 * read from behind, a mailbox opened from its back. A piece not listed is used from whichever side is nearest.
 */
export const USE_SIDES: Readonly<Partial<Record<string, readonly PieceSide[]>>> = {
  // Their papers, the painted tree, the cross and the stove's fire face down-left; the mailbox's door faces down-right.
  mural: [PIECE_SIDE.downLeft],
  'placa-mata': [PIECE_SIDE.downLeft],
  'caixa-doacao': [PIECE_SIDE.downLeft],
  fogao: [PIECE_SIDE.downLeft],
  'caixa-correio': [PIECE_SIDE.downRight],
}

/** The middle share of a side's face the farmer stands before, so he is seen in front of it and not at its corner. */
export const USE_SIDE_FACE_SHARE = 0.5
