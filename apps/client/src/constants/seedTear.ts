import type { CropRole, WaterNeed } from '@ff2/shared'

/**
 * A seed's facts under torn paper (Lucas 2026-12-26): its "i" tears a strip of the receipt from right to left, the
 * strip folds over itself on the way, and what the seed asks for is on the sheet underneath. All sizes are art px in
 * the receipt's own coordinates (ShopControls).
 */

/** The torn sheet's place: its middle over the receipt's rows, from the paper's left edge. */
export const TEAR_HOLE = { width: 290, height: 94, y: 327 } as const

/** A cut of the art's sheet (art/scenes/hud-ficha-rasgo.json): x, y, width, height. */
type Cut = readonly [number, number, number, number]
export const TEAR_CUT = {
  under: [0, 0, TEAR_HOLE.width, TEAR_HOLE.height],
  clock: [115, 98, 21, 21],
  thermometer: [139, 98, 11, 21],
} as const satisfies Record<string, Cut>
/** The strip folded over itself, wider the more of it came off. */
export const TEAR_FOLDS: readonly Cut[] = [
  [1, 98, 7, 87],
  [11, 98, 11, 88],
  [25, 98, 15, 87],
  [43, 98, 18, 87],
  [64, 98, 21, 87],
  [88, 98, 24, 85],
]

export const TEAR_LOOK = {
  /** Where the front of the tear starts and where it stops: the folded strip stays in sight at the left. */
  from: 289,
  rest: 18,
  /** The front is drawn in bands this tall, each a little further than the next: that is its slant. */
  bandHeight: 6,
  /** How far the head of the front runs ahead of its foot once it rests. */
  restSlant: 6,
  /** The folded strip hangs this far under the hole's top, its right side this far past the front. */
  foldTop: 3,
  foldOverlap: 1,
  /** The shade the strip throws on the sheet underneath, kept off its torn rims. */
  shade: { width: 3, tint: 0xb88a66, rim: 8, untilRight: 12 },
  /** Less than this has come off: nothing shows yet. */
  shownFrom: 0.015,
} as const

export interface TearStep {
  /** How much of the strip is off when the step ends (a hair over 1 as it is let go). */
  to: number
  /** The front's slant when the step ends. */
  slant: number
  ms: number
  ease: string
  /** Specks of paper that jump off as it starts. */
  flecks: number
}

/** Two short jerks that give back a little, one long pull, and the strip settles. */
export const TEAR_OPEN: readonly TearStep[] = [
  { to: 0.12, slant: 10, ms: 70, ease: 'Quad.easeOut', flecks: 4 },
  { to: 0.17, slant: 4, ms: 50, ease: 'Quad.easeInOut', flecks: 0 },
  { to: 0.42, slant: 12, ms: 95, ease: 'Quad.easeOut', flecks: 5 },
  { to: 0.47, slant: 5, ms: 45, ease: 'Quad.easeInOut', flecks: 0 },
  { to: 1.012, slant: 10, ms: 220, ease: 'Cubic.easeOut', flecks: 6 },
  { to: 1, slant: TEAR_LOOK.restSlant, ms: 70, ease: 'Quad.easeOut', flecks: 0 },
]
/** The strip unfolds back over the facts in one go, from wherever it is; `ms` is from fully open. */
export const TEAR_CLOSE: TearStep = { to: 0, slant: 2, ms: 230, ease: 'Quad.easeInOut', flecks: 0 }
/** Whole again, the paper settles down by a pixel. */
export const TEAR_SETTLE = { y: 1, ms: 90 } as const

/** Specks of paper off the front: they jump and fall. Ranges are [least, most]. */
export const TEAR_FLECKS = {
  colours: [0xf3c79c, 0xfff6ea, 0xfff6ea],
  sizes: [
    [2, 3],
    [3, 2],
    [3, 2],
    [4, 2],
  ],
  /** From the middle of the hole to the torn side it jumps off. */
  side: 40,
  drift: [-14, 26],
  fall: [18, 32],
  ms: [420, 580],
} as const

/** The round key and its marks: the "i" on the whole paper, the X once the tear has passed under it. */
export const INFO_KEY = { size: 40, letterScale: 1.18, closeSize: 33, closeIcon: 31 } as const

export const SEED_FACT_INK = { fact: 0x48220e, note: 0x5f3018 } as const
/**
 * Rows of the sheet underneath, from the hole's top left corner: what a harvest gives, what the seed asks for, what it is
 * good for. The last two end before the round X.
 */
export const SEED_FACTS = {
  left: 31,
  harvest: { y: 22, max: 245 },
  iconX: 36,
  wordsX: 47,
  climateY: 46,
  climateMax: 106,
  drop: { x: 168, icon: 'gota-cheia' },
  water: { x: 179, max: 58 },
  note: { y: 70, max: 212 },
} as const

export const SEED_FACT_TEXT = {
  /** One harvest without stars, sold whole to Danilo: the wiki's "Rende" and "XP". */
  harvest: { reis: (amount: string) => `Rende ${amount}`, xp: (xp: number) => `e ${xp} XP` },
  climate: (minC: number, maxC: number) => `${minC} a ${maxC} °C`,
  water: { low: 'Baixa', medium: 'Média', high: 'Alta' } satisfies Record<WaterNeed, string>,
  /** The last line: what the crop's kind is good for beside the others of its Nível (#324), as the wiki says it. */
  note: {
    steady: 'Réis e XP na medida',
    fast: 'Cresce mais rápido',
    reis: 'Mais réis, menos XP',
    xp: 'Mais XP, menos réis',
  } satisfies Record<CropRole, string>,
} as const
