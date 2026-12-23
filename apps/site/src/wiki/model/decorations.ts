import { DECORATION, INDOOR_DECORATIONS, TOUCH_DECORATIONS } from '@ff2/shared'

/** Include each festival's stock year-round in the guide, but leave out fair exclusives. */
export const carpentryPieces = DECORATION.filter((piece) => !piece.fairOnly)

/** One of these is at the village fair each week, in this order. */
export const fairPieces = DECORATION.filter((piece) => piece.fairOnly)

export const touchPieces = DECORATION.filter((piece) => (TOUCH_DECORATIONS as readonly string[]).includes(piece.id))
export const fitsIndoors = (id: string): boolean => (INDOOR_DECORATIONS as ReadonlySet<string>).has(id)
