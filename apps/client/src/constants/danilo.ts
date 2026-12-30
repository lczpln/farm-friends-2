import { atDensity } from '@ff2/shared'
import type { LightKind } from './lighting'
import { FEEL, PAPER_BAD_INK, PAPER_GOOD_INK, PAPER_INK } from './ui'

/** Danilo speaks with the market voice (fala_feirante: the fair is Tia Lurdinha's now, so it was free). */
export const DANILO_VOICE = { id: 'fala_feirante', semitones: 0 } as const

/** Danilo's pinned letters and the paper behind the midnight receipt. Sizes in art px. */
export const DANILO_NOTE_LOOK = {
  /** The tilt (degrees): a paper left on the box, not a window. */
  tiltDegrees: -2.5,
  padding: atDensity(6),
  /** The title's top, clear of the pin. */
  titleTop: atDensity(8),
  ink: PAPER_INK,
  /** Space between parts of a line in the theft and forge letters. */
  coinGap: atDensity(3),
  /** The pin at the top middle: a red head with a light spot and its shadow on the paper. */
  pin: { radius: atDensity(3.5), head: 0xc0473a, rim: 0x30140f, spot: 0xf2b7a0, shadow: 0x000000, shadowAlpha: 0.25 },
  /** The folded corner at the bottom right: the back of the paper, in shadow. */
  dogEar: { size: atDensity(10), back: 0xdcc69c, crease: 0xb39a6e },
  /** His scrawl under the paid line, at the right: a pen line of a few loops, in faded ink (art px). */
  scrawl: { width: atDensity(22), height: atDensity(4), loops: 3, line: atDensity(1), alpha: 0.7 },
  /** It drops in from above and swings to its tilt; it folds away upwards when read. */
  motion: { inMs: 320, dropFrom: atDensity(40), swingDegrees: 4, outMs: 220, dimAlpha: 0.35 },
  /** The thefts note (#191): at most this many lines (the last says how many more), spaced, centred a little under the middle. */
  maxLines: 3,
  /** The friends who helped with good luck powder (#359): a day's 15 plants take five friends, all told by name. */
  maxFriends: 5,
  /** "e mais N" keeps close to the rows it goes on with, and who helped stands apart from who took (critic). */
  moreHeight: atDensity(12),
  groupGap: atDensity(4),
  lineGap: atDensity(2),
  linesDrop: atDensity(4),
  /** His words round the thefts: how wide a line runs, the title's room over them, his scrawl's under them, the space between. */
  textWidth: atDensity(132),
  titleHeight: atDensity(25),
  scrawlHeight: atDensity(16),
  letterGap: atDensity(5),
  /** A long letter shrinks before it comes nearer than this to the screen's edge. */
  screenMargin: atDensity(8),
  /** Who did what, one row each: how wide it may run and its thing's icon (art px of the screen). */
  rowWidth: atDensity(138),
  theftIcon: atDensity(16),
  /** A name in the small capitals stands this much higher, on the same foot as the words beside it. */
  smallCapitalsRise: atDensity(2),
  /**
   * "levou" on a red tag, "ajudou" on a green one: what happened is seen before it is read (Lucas 2026-12-29). The tag
   * reaches `above` and `below` the letters' middle, clear of the j's tail; its corners are cut by `corner`.
   */
  verbTag: {
    took: PAPER_BAD_INK,
    helped: PAPER_GOOD_INK,
    letters: 0xfff3d6,
    paddingX: atDensity(3),
    above: atDensity(6),
    below: atDensity(7),
    corner: atDensity(1),
  },
  /** The sale letters' second line. */
  fadedInk: 0x7a5a44,
} as const

/**
 * Danilo's lantern at night (Lucas 2026-12-11; critic r2: it must read as a lantern before it reads as Danilo). The
 * light, the flame's core and the pool walk with the lantern's glass, the sheet point `point` of his frame; until his
 * sheet is baked they sit at `fallback` from his foot (world px). The pool lies on the ground under the glass.
 */
export const DANILO_LANTERN = {
  point: 'lampiao.chama',
  fallback: { x: atDensity(5), y: -atDensity(12) },
  glass: [{ kind: 'lantern', x: 0, y: 0 }],
  ground: [{ kind: 'lanternGround', x: 0, y: 0 }],
  /** The flame's core over the glass, drawn over the night (art px at density 2): light yellow in an amber halo. */
  flame: { coreWidth: 2, coreHeight: 3, halo: 1, core: 0xfff4b0, haloColour: 0xffa040 },
  /** Over the light map, so the night never dims the flame. */
  flameOverLightMap: 2,
} as const satisfies Record<string, unknown> & {
  glass: readonly { kind: LightKind; x: number; y: number }[]
  ground: readonly { kind: LightKind; x: number; y: number }[]
}

/** Draw order of Danilo's note (added to UI_DEPTH): over the HUD and the bag, under the other-tab sheet. */
export const DANILO_NOTE_DEPTH = { dim: 50, paper: 51 } as const

/**
 * Danilo empties the box (critic r1-r3, the "sold" moment): the box squashes once per handful with a rebound and a
 * puff of dust; what he took (one icon per item kind, at most `maxIcons`, `everyMs` apart) flies in a small arc, in the
 * world at about half the Bolsa's size, from the box's top to his shoulder where the sack hangs, under his name tag
 * (faded meanwhile); he hefts the sack as each lands. The coins leave him for the réis only after the last item.
 * Sizes in world px (art px at density 2).
 */
export const DANILO_EMPTY_BOX = {
  maxIcons: 6,
  everyMs: 200,
  flight: { ms: 460, arc: atDensity(7), scale: 0.5, endScale: 0.35 },
  boxTopAboveFoot: atDensity(10),
  shoulderAboveFoot: 26,
  boxSquash: { squash: 0.14, rebound: 0.05, downMs: 70, upMs: 90, settleMs: 80 },
  reach: { degrees: 10, scaleY: 0.91, ms: 170 },
  heft: { scaleY: 0.97, ms: 80 },
  /** The flying items' depth over the light map (the names are higher still). */
  flightOverLightMap: 2,
  tagAlpha: 0.3,
  /** The tag stays faded until the last coin of a full burst has flown past it (critic r4: coin and letters crossed). */
  tagBackAfterMs: FEEL.flyMs + (FEEL.maxCoinsFlying - 1) * FEEL.flyStaggerMs,
  /** The server sends his line right after the payment; past this the coins fly anyway (a lost message). */
  saidWaitMs: 1500,
} as const
