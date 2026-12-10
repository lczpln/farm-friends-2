import { atDensity } from '@ff2/shared'

/**
 * Beauty pass step 3 (Lucas, 2026-12-09): small life in the air. Leaves let go by broadleaf trees, sun dust in the
 * low light of morning and late afternoon, fireflies near the stream and the bushes at night (critic: only there).
 * Looks only, from the client's own dice; nothing in the rules hangs on them.
 */

/** Trees that drop leaves (map piece names); pines keep their needles. */
export const LEAF_TREES: ReadonlySet<string> = new Set([
  'arvore',
  'arvore_larga',
  'arvore_alta',
  'laranjeira',
  'mangueira',
  'jabuticabeira',
])

export const FALLING_LEAVES = {
  /** One leaf from some tree in view, this often (ms). */
  everyMs: { min: 1400, max: 3600 },
  /** Leaves falling at once, at most (a small pool). */
  pool: 4,
  /** Where on the crown a leaf lets go: its lower part, as shares of the piece's picture from the foot up... */
  crownHeight: { min: 0.42, max: 0.62 },
  /** ...and across, as a share of the picture's half width either side of the trunk. */
  crownSpread: 0.6,
} as const

/** Fireflies: tiny blinking lights wandering low over the stream's bank and round the bushes at night. */
export const FIREFLIES = {
  /** At most this many on a map. */
  max: 16,
  /** Per bush. */
  perBush: 2,
  /** Over the stream's bank (water cells), in all. */
  byWater: 8,
  /** Fireflies by the water gather over these pieces (grass tufts) within `bankReach` world px of the stream. */
  bankPiece: 'tufo',
  bankReach: atDensity(48),
  /** Shown once the night lights are this far up (0..1). */
  fromLights: 0.6,
  colour: 0xe4ff5c,
  /** How far one strays from its spot (world px) and how high it hovers over the ground. */
  wander: { x: atDensity(10), y: atDensity(5) },
  hover: { min: atDensity(4), max: atDensity(14) },
  /** One wander loop and one blink, in ms. */
  wanderMs: 9000,
  blinkMs: { min: 1800, max: 3400 },
  /** Share of a blink spent lit. */
  litShare: 0.45,
} as const

/** Sun dust: a few warm motes rising slowly in the low sun's light (golden hours only). */
export const SUN_DUST = {
  count: 14,
  colour: 0xffe2a0,
  /** At its brightest (ADD). */
  alpha: 0.85,
  /** Golden hours (Brasília minutes): fades in from `from`, full at `peak`, gone at `to`. */
  windows: [
    { from: 6 * 60, peak: 7 * 60, to: 8 * 60 + 30 },
    { from: 16 * 60, peak: 17 * 60 + 15, to: 18 * 60 + 20 },
  ],
  /** Drift in world px per second (up and with the wind), and a mote's life in ms. */
  velocity: { x: atDensity(3), y: -atDensity(4) },
  lifeMs: { min: 3500, max: 6500 },
} as const

/** Texture keys drawn in code. */
export const AMBIENT_TEXTURE = {
  firefly: 'ar-vagalume',
  dust: 'ar-poeira',
} as const
