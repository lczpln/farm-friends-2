import { DECORATION, FENCE_ITEM, isTiedToGate, INDOOR_DECORATIONS, TOUCH_DECORATIONS } from '@ff2/shared'

/** The fence's pictures in the sheet are not named like the items. */
const FENCE_ICON: Readonly<Record<string, string>> = { [FENCE_ITEM.run]: 'cerca', [FENCE_ITEM.gate]: 'portao-cerca' }

/** The sheet's icon of a decoration: its own id, except for the fence. */
export const decorationIcon = (id: string): string => FENCE_ICON[id] ?? id

/** Include each festival's stock year-round in the guide, but leave out fair exclusives. */
export const carpentryPieces = DECORATION.filter((piece) => !piece.fairOnly)

/** One of these is at the village fair each week, in this order. */
export const fairPieces = DECORATION.filter((piece) => piece.fairOnly)

/** These go only on the farm's gate. */
export const gatePieces = DECORATION.filter((piece) => isTiedToGate(piece.id))

export const touchPieces = DECORATION.filter((piece) => (TOUCH_DECORATIONS as readonly string[]).includes(piece.id))
export const fitsIndoors = (id: string): boolean => (INDOOR_DECORATIONS as ReadonlySet<string>).has(id)
