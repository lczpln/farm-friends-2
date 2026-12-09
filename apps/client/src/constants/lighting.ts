import { atDensity } from '@ff2/shared'

/**
 * Runtime light (critic + Lucas, 2026-12-09, step 1 of the beauty pass). Atelier paints the sun into every asset;
 * on top of that the world is multiplied by a light map: the sky's colour for the Brasília hour, plus warm light
 * pools that open at dusk on windows, lanterns and forges. The HUD and bubbles sit above it and are never tinted.
 */

/** One point of the day's colour ramp: at `minute` past Brasília midnight the world is multiplied by `colour`. */
export interface DaylightKey {
  minute: number
  colour: number
  /** How strongly the night lights shine at this time, 0 (off) to 1 (full). */
  lights: number
  /**
   * Warm light added over the world (0xRRGGBB, 0 = none): a low sun glows rather than only tinting, or the green
   * grass turns to mud under an orange multiply.
   */
  glow: number
}

const at = (hour: number, minute = 0): number => hour * 60 + minute

/** White multiplies nothing: the art as atelier drew it. */
export const DAYLIGHT_NEUTRAL = 0xffffff
/** Night ambient: dark blue, still light enough to read the farm and to work by. */
export const NIGHT_AMBIENT = 0x5a6aa4

/**
 * The day's colour ramp, in order, interpolated linearly between keys and wrapping at midnight: golden morning,
 * neutral midday, orange late afternoon, a short purple dusk, dark blue night. Fixed hours (no seasons yet).
 */
export const DAYLIGHT_KEYS: readonly DaylightKey[] = [
  { minute: at(0), colour: NIGHT_AMBIENT, lights: 1, glow: 0 },
  { minute: at(4, 30), colour: NIGHT_AMBIENT, lights: 1, glow: 0 },
  { minute: at(5, 30), colour: 0x9c8cc0, lights: 0.6, glow: 0 },
  { minute: at(6, 30), colour: 0xffe6c4, lights: 0, glow: 0x261204 },
  { minute: at(9), colour: 0xfff6ea, lights: 0, glow: 0 },
  { minute: at(11), colour: DAYLIGHT_NEUTRAL, lights: 0, glow: 0 },
  { minute: at(15), colour: DAYLIGHT_NEUTRAL, lights: 0, glow: 0 },
  { minute: at(16, 30), colour: 0xffeedc, lights: 0, glow: 0x100800 },
  { minute: at(17, 30), colour: 0xffd4ac, lights: 0.2, glow: 0x341604 },
  { minute: at(18, 30), colour: 0x9c8cc0, lights: 0.7, glow: 0x0c0408 },
  { minute: at(19, 30), colour: NIGHT_AMBIENT, lights: 1, glow: 0 },
]

/** Above every y-sorted world sprite and the farmer's ghost, under names, bubbles and the HUD. */
export const LIGHT_MAP_DEPTH = 750_000

/** How a light looks: its pool's radii (art px; ry < rx lies on the ground), colour, strength and flicker. */
export interface LightLook {
  radiusX: number
  radiusY: number
  colour: number
  /** 0..1: the light added at the pool's heart, before the hour's `lights` scales it. */
  strength: number
  /** 0 = steady (a window); a flame wavers its strength by up to this share. */
  flicker: number
}

/** Light pools are drawn in this many hard steps, dithered where two steps meet, so light stays pixel art. */
export const LIGHT_BANDS = 4
/** Width of the dithered seam between two bands, as a share of one band. */
export const LIGHT_DITHER_SHARE = 0.5
/** Flames step to a new strength this often (ms), like a hand-drawn loop, not every frame: fewer light map redraws. */
export const FLICKER_STEP_MS = 90
/** The texture holding every light look's pool (one frame per kind). */
export const GLOW_ATLAS_KEY = 'luz-pocas'
/** Flame flicker: how fast it wavers (cycles per second, two mixed so it never loops visibly). */
export const FLICKER_HZ = [1.7, 4.3] as const

export const LIGHT_LOOK = {
  /** The glass of a lit window: a small warm glow around the pane. */
  window: { radiusX: atDensity(14), radiusY: atDensity(14), colour: 0xffc470, strength: 0.85, flicker: 0 },
  /** The light a window or a door throws on the ground in front of the house. */
  groundPool: { radiusX: atDensity(40), radiusY: atDensity(20), colour: 0xe8a050, strength: 0.6, flicker: 0 },
  /** A wall lantern or a street lamp: a bright flame with a wide pool. */
  lantern: { radiusX: atDensity(22), radiusY: atDensity(22), colour: 0xffb860, strength: 0.9, flicker: 0.08 },
  /** A forge's mouth: a strong, red, restless light. */
  forge: { radiusX: atDensity(36), radiusY: atDensity(26), colour: 0xff8a40, strength: 1, flicker: 0.15 },
} as const satisfies Record<string, LightLook>

export type LightKind = keyof typeof LIGHT_LOOK

/** A light on a piece: where it shines, in art px from the piece's foot (its atlas pivot), and what it is. */
export interface PieceLight {
  kind: LightKind
  x: number
  y: number
}

/**
 * The lights each piece (atlas frame) carries, measured on its drawing (density 2 art px from the pivot). Add a
 * piece here when its art lands: the village's lamps and the smithy's forge come with the Vila do Sino buildings.
 */
export const PIECE_LIGHTS: Readonly<Record<string, readonly PieceLight[]>> = {
  'casa-pedra': [
    { kind: 'window', x: -68, y: -92 },
    { kind: 'window', x: -76, y: -30 },
    { kind: 'window', x: -34, y: -22 },
    { kind: 'window', x: 61, y: -50 },
    { kind: 'lantern', x: -112, y: -50 },
    { kind: 'groundPool', x: -78, y: 22 },
  ],
}

/** Debug builds only: `?hora=21` or `?hora=21:30` shows that Brasília hour's light (proofs and checks). */
export const LIGHT_HOUR_QUERY = 'hora'
