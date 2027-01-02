import { atDensity } from '@ff2/shared'
import { looksOf } from './treeLooks'

/**
 * Beauty pass step 3 (Lucas, 2026-12-09): small life in the air. Leaves let go by broadleaf trees, sun dust in the
 * low light of morning and late afternoon, fireflies near the stream and the bushes at night (critic: only there).
 * Looks only, from the client's own dice; nothing in the rules hangs on them.
 */

/** Trees that drop leaves (map piece names); pines keep their needles. */
export const LEAF_TREES: ReadonlySet<string> = new Set([
  ...looksOf('arvore', 'arvore_cipos', 'arvore_larga', 'arvore_alta'),
  'laranjeira',
  'mangueira',
  'jabuticabeira',
])

export const FALLING_LEAVES = {
  /** One leaf from some tree in view, this often (ms). */
  everyMs: { min: 1400, max: 3600 },
  /** Leaves falling or lying at once, at most (a small pool). */
  pool: 4,
  /** Where on the crown a leaf lets go: its lower part, as shares of the piece's picture from the foot up... */
  crownHeight: { min: 0.42, max: 0.62 },
  /** ...and across, as a share of the picture's half width either side of the trunk. */
  crownSpread: 0.6,
  /**
   * A pendulum on the way down (critic r1): it swings this far either side (world px), slowing at each turn and
   * rising a little there, one full swing per `swingMs`, falling `fallSpeed` px per second.
   */
  swing: atDensity(5),
  swingRise: atDensity(1.5),
  swingMs: 1500,
  fallSpeed: atDensity(15),
  /** How far it falls (world px): it lands this far below where it let go, then lies flat, then fades. */
  fall: { min: atDensity(40), max: atDensity(50) },
  lieMs: 1000,
  fadeMs: 400,
} as const

/**
 * A blow on a trunk shakes leaves loose (Lucas 2026-12-11): 3 per blow from anywhere on the crown, tumbling and
 * swinging like the idle ones but quicker, all the way down to the ground round the trunk's foot.
 */
export const SHAKEN_LEAVES = {
  /** Green leaves of the crown (critic r15: orange specks read as sparks), and now and then a dry one among them. */
  count: 3,
  dryEveryBlows: 3,
  /** Leaves that can be falling or lying from blows at once, on top of the idle ones. */
  pool: 16,
  /** Where they let go: shares of the piece's picture from the foot up, and of its half width either side. */
  crownHeight: { min: 0.45, max: 0.8 },
  crownSpread: 0.75,
  /** They land this far below the trunk's foot (world px): on the ground in front of it, not on its base. */
  landBelowFoot: { min: atDensity(2), max: atDensity(10) },
  swing: atDensity(6),
  swingRise: atDensity(1.5),
  swingMs: 1100,
  fallSpeed: atDensity(32),
} as const

/** Ripe fruit leaves a tree, in its owner's hands or a thief's: more leaves, all green, from inside the crown, each at a pace of its own. */
export const PICKED_LEAVES = {
  ...SHAKEN_LEAVES,
  count: 8,
  dryEveryBlows: Infinity,
  crownHeight: { min: 0.3, max: 0.85 },
  crownSpread: 0.6,
  /** From the slowest leaf to the quickest, as shares of `fallSpeed`. */
  paces: { min: 0.55, max: 1.15 },
} as const

/** Fireflies: tiny blinking lights wandering low over the stream's bank and round the bushes at night. */
export const FIREFLIES = {
  /** At most this many on a map. */
  max: 48,
  /** Per bush (critic: 3-4). */
  perBush: { min: 3, max: 4 },
  /** Loose groups over the stream's bank (critic: groups of 2-3, not spread evenly, 5+ lit on a stream screen): one
   * group per this many bank spots (tufts near the water). */
  bankSpotsPerGroup: 3,
  perBankGroup: { min: 2, max: 3 },
  /** How far a group's fireflies scatter from its spot (world px). */
  groupScatter: atDensity(9),
  /** Fireflies by the water gather over these pieces (grass tufts) within `bankReach` world px of the stream. */
  bankPiece: 'tufo',
  bankReach: atDensity(48),
  /** Shown once the night lights are this far up (0..1). */
  fromLights: 0.6,
  /** The 2x2 heart, and the warmer halo round it: a real glow that lifts the ground under it a little. */
  colour: 0xd8f070,
  haloColour: 0xf0d878,
  /** The halo's radius (world px) and its strength at the heart (ADD). */
  haloRadius: atDensity(7),
  haloStrength: 0.45,
  haloBands: 3,
  /** How far one strays from its spot (world px) and how high it hovers over the ground. */
  wander: { x: atDensity(10), y: atDensity(5) },
  hover: { min: atDensity(4), max: atDensity(14) },
  /** One wander loop and one blink, in ms. */
  wanderMs: 9000,
  blinkMs: { min: 1800, max: 3400 },
  /** Share of a blink spent lit, and how long it takes to light up or go out (ms), so the eye can follow one. */
  litShare: 0.65,
  fadeMs: 350,
  /** How long one takes to go in from the rain, or to come back out after it (ms). */
  shelterMs: 1200,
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
  /** Motes gather in diagonal bands of light from the sun (upper left), this far apart (world px), and some round
   * tree crowns (share of the motes). None over the HUD's strip at the top of the screen (world px at zoom 1). */
  bandSpacing: atDensity(60),
  nearTrees: 0.35,
  hudTop: atDensity(28),
  /** Drift in world px per second (up and with the wind), and a mote's life in ms. */
  velocity: { x: atDensity(3), y: -atDensity(4) },
  lifeMs: { min: 3500, max: 6500 },
} as const

/** Texture keys drawn in code. */
export const AMBIENT_TEXTURE = {
  smoke: 'ar-fumaca',
  steam: 'ar-vapor',
  butterfly: 'ar-borboleta',
  firefly: 'ar-vagalume',
  fireflyHalo: 'ar-vagalume-halo',
  dust: 'ar-poeira',
} as const

/** Where the smoke leaves each building with a hearth: art px from the piece's foot to the chimney's mouth. */
export const CHIMNEYS: Readonly<Record<string, { x: number; y: number }>> = {
  'casa-pedra': { x: 60, y: -168 },
  'casa-ana': { x: 50, y: -147 },
  'casa-cedinho': { x: -14, y: -164 },
  forja: { x: 61, y: -137 },
  forno_quebrada: { x: 14, y: -60 },
  forno_consertado: { x: 14, y: -60 },
  fogao: { x: -3, y: -103 },
}

/** A loop of round puffs drawn once in code (`world/puffShape`). */
export interface PuffLook {
  texture: string
  frame: { width: number; height: number }
  frames: number
  frameMs: number
  puffs: number
  /** The mouth in the frame, and how far above it the last puff fades (px). */
  mouth: { x: number; y: number }
  rise: number
  /** A puff's radius at the mouth, and how much it gains by the top. */
  radius: number
  growth: number
  /** How far the plume drifts aside by the top, and how it winds on the way. */
  drift: number
  winding: number
  /** Opacity by age, in hard steps (youngest first). */
  alphas: readonly number[]
  /** Lit from the upper left, body, and shaded. */
  tones: { light: number; body: number; shade: number }
  alpha: number
}

/** A column of puffs thickens in this long as its fire catches, and thins away in as long once it is out. */
export const PUFF_FADE_MS = 1_400

/**
 * Chimney smoke (Lucas 2026-12-24): a loop of round puffs drawn once in code. Each is born small and solid at the
 * mouth, and grows, drifts aside and thins as it rises. A pixel shows only its youngest puff, so they never pile up.
 */
export const CHIMNEY_SMOKE = {
  texture: AMBIENT_TEXTURE.smoke,
  frame: { width: 64, height: 112 },
  frames: 12,
  frameMs: 143,
  puffs: 8,
  mouth: { x: 20, y: 107 },
  rise: 88,
  radius: 3.5,
  growth: 8.5,
  drift: 18,
  winding: 3.2,
  alphas: [0.92, 0.86, 0.76, 0.64, 0.5, 0.36, 0.22, 0.1],
  /** Warm greys of the art's palette. */
  tones: { light: 0xf3ebdc, body: 0xdcd1c2, shade: 0xbcb0a2 },
  alpha: 0.9,
  /** The plume leans with the wind: its share of its height at `fullKmh`, plus a slow waver. */
  lean: 0.7,
  fullKmh: 30,
  waver: 0.05,
  waverMs: 10_500,
} as const satisfies PuffLook & Record<string, unknown>

/** The steam over the kitchen's pan while a dish cooks (#803): thinner than smoke, and gone before it reaches the wall's top. */
export const PAN_STEAM = {
  texture: AMBIENT_TEXTURE.steam,
  frame: { width: 32, height: 48 },
  frames: 12,
  frameMs: 120,
  puffs: 5,
  mouth: { x: 14, y: 44 },
  rise: 34,
  radius: 2,
  growth: 4.5,
  drift: 4,
  winding: 3,
  alphas: [0.9, 0.84, 0.7, 0.5, 0.3, 0.14],
  tones: { light: 0xffffff, body: 0xf7f1e8, shade: 0xe6dccf },
  alpha: 0.85,
} as const satisfies PuffLook

/** Butterflies by day over the flowers and ripe sunflowers in view (Lucas 2026-12-24). Three at most: one to follow, not a swarm. */
export const BUTTERFLIES = {
  count: 3,
  tints: [0xffffff, 0xffc860, 0x9fd0ff],
  /** Pieces and ripe crops they visit (starts of their names), and how high over the foot each one's flowers are (world px). */
  flowers: { florzinhas: 14, tufo_flor: 14, girassol_maduro: 46 },
  /** Out between these Brasília minutes, and only while the air is this open (clearAirOf): never in rain or fog. */
  from: 7 * 60 + 30,
  to: 17 * 60 + 20,
  fromClearAir: 0.45,
  /** They dance round a flower this wide (world px), one loop in `wanderMs`, then fly on to another within `reach`. */
  wander: { x: 40, y: 15 },
  wanderMs: 11_000,
  stayMs: { min: 6000, max: 13_000 },
  reach: 260,
  speed: 46,
  fadeMs: 500,
  /** One with no flower in view looks for one again this often. */
  lookMs: 400,
  /** Wings: open, half, closed, half. */
  wingFrames: [0, 1, 2, 1],
  wingMs: 110,
} as const
