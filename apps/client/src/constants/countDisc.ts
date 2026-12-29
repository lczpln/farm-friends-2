import { atDensity } from '@ff2/shared'
import { LEVEL_PIP } from './ui'

/**
 * The day's counts under the energy bar, beside the medal: the thief (#651) and a friend's good luck powder (#359). Each
 * is a paper disc smaller than the clock's, in the clock's tones. A finger gets more than the picture: `touch` px a side from the disc's upper left, down over its pip.
 */
export const COUNT_DISC = {
  key: 'disco-ladrao',
  size: atDensity(16),
  rimWidth: 1,
  colours: { fill: 0xfdd6b0, light: 0xffe2c7, rim: 0x30140f },
  bounce: { scale: 2, ms: 260 },
  gapLeft: atDensity(2),
  /** Between two of them in the row. */
  gapBetween: atDensity(3),
  gapAbove: atDensity(1),
  touch: atDensity(23),
} as const

/** The number on a disc: the Nível pip's look, at its lower right, clear of the thief's eyes. */
export const COUNT_PIP = {
  ...LEVEL_PIP,
  offsetX: atDensity(8),
  offsetY: atDensity(6),
  besideDisc: { offsetX: atDensity(5), offsetY: atDensity(8) },
} as const

/**
 * A full count: the visitor may take nothing more here, the player's own farm can lose nothing more today, or there is no
 * luck left to give here.
 */
export const COUNT_LIMIT = { blocked: 'blocked', safe: 'safe', done: 'done' } as const
export type CountLimit = (typeof COUNT_LIMIT)[keyof typeof COUNT_LIMIT]

/** A closed padlock, one char per screen px. */
export const PADLOCK = {
  rows: ['..xxxx..', '.xx..xx.', '.xx..xx.', 'xxxxxxxx', 'xxx..xxx', 'xxx..xxx', 'xxxxxxxx', 'xxxxxxxx'],
  colour: 0xfff4dc,
} as const

/** A check, one char per screen px. */
const CHECK = {
  rows: ['.......xx', '......xxx', 'xx...xxx.', 'xxx.xxx..', '.xxxxx...', '..xxx....', '...x.....'],
  colour: 0xfff4dc,
} as const

const GREEN = { fill: 0x5c9a3a, light: 0xa9d873, rim: 0x234a18 } as const

/**
 * The padlock that takes the count's place at a limit (Lucas 2026-12-23: "ja fique claro que chegou no limite"): red
 * where the player is stopped, green where it guards their own farm. Good deeds done for the day get a check instead.
 */
export const COUNT_LIMIT_PIP = {
  blocked: {
    ...LEVEL_PIP,
    key: 'roubo-bloqueado',
    colours: { fill: 0xd8453a, light: 0xff9a7c, rim: 0x5a1410 },
    glyph: PADLOCK,
    bounce: { scale: 3, ms: 320 },
  },
  safe: {
    ...LEVEL_PIP,
    key: 'roubo-protegido',
    colours: GREEN,
    glyph: PADLOCK,
    bounce: { scale: 3, ms: 320 },
  },
  done: {
    ...LEVEL_PIP,
    key: 'contagem-feita',
    colours: GREEN,
    glyph: CHECK,
    bounce: { scale: 3, ms: 320 },
  },
} as const

/** At a limit the picture fades behind the mark; a try past it jolts the disc. */
export const COUNT_LIMIT_FEEL = {
  iconAlpha: 0.45,
  fadeMs: 250,
  shake: { px: atDensity(2), swings: 3, ms: 300 },
} as const

/** The lines of a count's panel (it hangs on the weather panel's frame). */
export const COUNT_PANEL = {
  maxRows: 3,
  row: atDensity(18),
  /** A footer's line takes half a row; the smallest paper holds three rows and one such line. */
  rowsPerFooterLine: 0.5,
  rowsOfFirstPaper: 3.5,
  gap: atDensity(4),
  quietAlpha: 0.6,
  /** A full line's words and count, in its mark's colour, dark enough to read on the paper. */
  limitInk: { blocked: 0xb0301f, safe: 0x3f6f24, done: 0x3f6f24 },
} as const
