/**
 * A seed's receipt beside its packet (Lucas 2026-12-28), the same in the Bolsa, the crate and the stall: its kind with
 * how long it grows, then two rows, what it costs or, in the Bolsa, what a harvest gives. All in the receipt's own art px.
 */
export const SEED_RECEIPT = {
  heroX: 37,
  /** Every row starts here. */
  left: 72,
  /** The middle of the first row: the kind's slip, the small clock, the time. */
  kindY: 298,
  clock: { width: 21, before: 8, after: 5 },
  /** The time at its longest ("2 h 05"). */
  timeMax: 66,
  /** The rows under it end before the round "i", which stands between them and clear of the time. */
  rows: { y: [325, 352], max: 160 },
  info: { x: 266, y: 338 },
  /** With a reputation tag: it hangs beside the quantity, between the time and the total, and the "i" goes up beside the name. */
  tagged: { y: [329, 363], sumMax: 114, totalMax: 212, tag: { x: 243, y: 329 }, infoY: 267 },
} as const

/** The slip a crop's kind is written on; `corner` is also how thick its rim is. */
export const ROLE_TAG = {
  height: 22,
  /** A pixel under the middle: the accent of "Mais réis" needs the room above. */
  wordY: 1,
  padding: 8,
  corner: 2,
  /** As another seed is picked its slip lands on the paper: how much larger it comes in (just short of the clock), and for how long. */
  lands: { from: 1.15, ms: 180 },
} as const
