import { DECORATION } from '@ff2/shared'

/** Include each festival's stock year-round in the guide, but leave out fair exclusives. */
export const carpentryPieces = DECORATION.filter((piece) => !piece.fairOnly)
