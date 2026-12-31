export const HEN_DAY_START_HOUR = 6
export const HEN_DAY_END_HOUR = 18
export const HEN_PECK_MS = [2000, 4000] as const
export const HEN_CLUCK_EVERY_MS = [20000, 40000] as const
export const HEN_CLUCK_MIN_GAP_MS = 4000
/** How big a nest and a feeder are drawn in a coop for this many hens: the more hens, the smaller. */
export const STATION_SIZE = {
  4: { nest: 1, feeder: 1 },
  8: { nest: 0.73, feeder: 0.94 },
  12: { nest: 0.58, feeder: 0.8 },
} as const
export const GRIND_MS = 600
export const GRIND_TURNS = 2
export const HEN_SOUNDS = ['galinha_1', 'galinha_2', 'bicar', 'moedor', 'ovo_pegar']
/** A handful of feed leaves the hand this long into the throw, and flies to the trough. */
export const FEED_THROW = { afterMs: 140, flightMs: 230, lift: 26 } as const
