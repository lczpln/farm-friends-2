export const HEN_DAY_START_HOUR = 6
export const HEN_DAY_END_HOUR = 18
export const HEN_PECK_MS = [2000, 4000] as const
export const HEN_CLUCK_EVERY_MS = [20000, 40000] as const
export const HEN_CLUCK_MIN_GAP_MS = 4000
export const GRIND_MS = 600
export const GRIND_TURNS = 2
export const HEN_SOUNDS = ['galinha_1', 'galinha_2', 'bicar', 'moedor', 'ovo_pegar']
/** A handful of feed leaves the hand this long into the throw, and flies to the trough. */
export const FEED_THROW = { afterMs: 140, flightMs: 230, lift: 26 } as const
