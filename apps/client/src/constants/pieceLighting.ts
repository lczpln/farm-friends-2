import type { LightKind } from './lighting'

/**
 * Pieces lit by their normal maps (Lucas, 2026-12-10: "cor com normal map" all day). Atelier exports each piece's
 * de-lit colour (art/projeto.json export.delit: the painted sprite divided by the light below) and its normal map in
 * two atlases of the pieces atlas's layout (pack key `pecas_luz`). Lit again by this same light, a piece is its
 * painted picture; the hour's sun and the lamps move the light around it.
 */

/** A direction in normal-map space: x right, y up the screen, z out of it (unit length). */
export interface LightDirection {
  x: number
  y: number
  z: number
}

/**
 * The light atelier painted under and took out of the colour (its export manifest, `delit`): ambient, the sun's share
 * at a face turned straight to it, and where it comes from (the project's upper-left light). Must match the export.
 */
export const PAINTED_LIGHT = {
  ambient: 0.8,
  sun: 0.45,
  direction: { x: -0.4535, y: 0.8254, z: 0.3362 } satisfies LightDirection,
} as const

/**
 * The light a piece takes is shown as a share of the painted light, rounded to this many steps per 1 (flat bands, as
 * the art is painted, never a smooth gradient).
 */
export const LIGHT_SHARE_STEPS = 8
/**
 * The most light a piece takes, as a share of the painted light. Above about 1.1 the leaf ramp's lightest tone turns
 * cream (critic, normal-map round 5).
 */
export const LIGHT_SHARE_CAP = 1.1
/**
 * Foliage (leaves, bushes, pines, weeds, vines, crop leaves) keeps its green under the warm sun (critic, integration
 * round): a warm light multiplied over green pulls it pink and cream. A pixel whose colour leads with green by this
 * share takes only the sun's value, not its tint, and a lower cap.
 */
export const FOLIAGE = {
  /**
   * A pixel counts as foliage when green is at least red times greenOverRed and above blue times greenOverBlue: the
   * leaf ramp's pale yellow-green highlights count, neutral greys (stone, roofs) and warm wood do not.
   */
  greenOverRed: 1,
  greenOverBlue: 1.15,
  capShare: 1.05,
} as const
/** Rec. 601 weights: the sun's value for foliage. */
export const LUMA_WEIGHTS = { r: 0.299, g: 0.587, b: 0.114 } as const
/** Glass and flames carry a black normal (atelier export.delit.emissive): decoded, its z is about -0.58. */
export const EMISSIVE_NORMAL_Z = -0.3

/**
 * The low sun of the golden hours (the ground shadows at their longest): lower over the left (less on the roofs,
 * more on the walls), warm and a little stronger. Between noon and then the sun is mixed by the shadows' length.
 */
export const GOLDEN_SUN = {
  direction: { x: -0.85, y: 0.35, z: 0.3 } satisfies LightDirection,
  colour: 0xffb070,
  /** Extra sun at the lowest, as a share of the painted sun. */
  gain: 0.6,
} as const

/** A lamp that lights the faces turned to it at night (Phaser point light, world px). */
export interface LampLight {
  colour: number
  radius: number
  /** Height above the picture plane, world px. */
  z: number
  intensity: number
}

/**
 * Lamps by the kind of piece light (constants/lighting PIECE_LIGHTS). Windows are left out: a lit window throws its
 * light onto the ground (the light map's pools), and glass is lit from within already.
 */
export const LAMP_LIGHTS: Partial<Record<LightKind, LampLight>> = {
  lantern: { colour: 0xffb060, radius: 70, z: 20, intensity: 0.8 },
  forge: { colour: 0xff8040, radius: 120, z: 18, intensity: 1.2 },
  torch: { colour: 0xffa050, radius: 110, z: 20, intensity: 1 },
}
/**
 * The night's light map multiplies a lamp's light afterwards (blue): a lamp's colour divides out this share of it, so
 * it lands warm instead of teal. All of it overshoots where the map is already warm.
 */
export const LAMP_TINT_SHARE = 0.6
/** A lamp is never made brighter than this to make up for the night tint. */
export const LAMP_GAIN_CAP = 1.6
/** Below this a colour channel of the night tint counts as this (no division by black). */
export const LAMP_TINT_FLOOR = 0.08
