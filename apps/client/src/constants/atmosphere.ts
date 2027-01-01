import { atDensity } from '@ff2/shared'
import type { LightKind, LightLook } from './lighting'

/**
 * Beauty pass step 3 (Lucas, 2026-12-09): the air over the world. A soft vignette, cloud shadows drifting over the
 * ground by day, and a small bloom on lit glass and flames at night. Each is a few sprites multiplied or added over
 * the world (under names, bubbles and the HUD), drawn once and only moved or faded afterwards.
 */

/** The screen's edges darken a little toward the corners, more at night. Banded and dithered like the light pools. */
export const VIGNETTE = {
  /** The darkening's colour (multiplied): a cool dusk violet, never black. */
  colour: 0x2a2440,
  /** Share of the way to the corner that stays clear. */
  clearShare: 0.62,
  /** How dark the corners get by day and at full night (0..1 of the colour's pull). */
  dayStrength: 0.3,
  nightStrength: 0.5,
  /** Hard steps from clear to the corner. */
  bands: 3,
  /** It is drawn by blocks of this size (px), only those it reaches. */
  block: { width: 32, height: 32 },
} as const

/**
 * Cloud shadows: a few irregular shapes sliding over the world by day, gone at night. Few and clear (critic step 3
 * round 1): a shadow crossing the farmer and the house should be an event, about 12-15% darker at its heart.
 */
export const CLOUD_SHADOW = {
  /** World px² of the drift span per cloud: about two or three on an upright phone's view at once. */
  areaPerCloud: 850 * 850,
  /** The shadow's colour (multiplied): a cool blue-grey, a hair warm-green so shaded grass stays alive (critic r2). */
  colour: 0x6a7c9e,
  /** Opacity at full day (heart ~14% darker); scaled down as the night lights come up. */
  alpha: 0.28,
  /** A cloud's length in tiles (its shadow lies on the iso ground, half as tall). */
  widthTiles: { min: 5, max: 8 },
  /** Drift in world px per second: with the wind, slowly. */
  velocity: { x: atDensity(5), y: atDensity(1.5) },
  /** A sky that clouds over or clears brings or takes each shadow over this long (seconds), never at once. */
  fadeS: 2.5,
  /** Hard steps from the rim to the heart: one clear band and a dithered edge band. */
  bands: 2,
} as const

/** The restored chapel's candlelit glass: a faint amber halo, so its pale walls never turn grey. */
const CHAPEL_HALO = { colour: 0xff9838, strength: 0.12, flicker: 0, flickerSpeed: 1 }

/** Bloom: a small additive halo on lit glass and flames, over the light map, at night only. */
export const BLOOM_LOOK = {
  pufferLamp: {
    radiusX: atDensity(11),
    radiusY: atDensity(11),
    colour: 0xffb45c,
    strength: 0.12,
    flicker: 0,
    flickerSpeed: 1,
  },
  chapelWindow: { ...CHAPEL_HALO, radiusX: atDensity(9), radiusY: atDensity(14) },
  chapelOculus: { ...CHAPEL_HALO, radiusX: atDensity(9), radiusY: atDensity(9) },
  window: {
    radiusX: atDensity(9),
    radiusY: atDensity(9),
    colour: 0xffc470,
    strength: 0.3,
    flicker: 0,
    flickerSpeed: 1,
  },
  lantern: {
    radiusX: atDensity(11),
    radiusY: atDensity(11),
    colour: 0xffb068,
    strength: 0.45,
    flicker: 0.05,
    flickerSpeed: 1.4,
  },
  /**
   * A carried lantern's pool, added over the light map (critic, Danilo r2): a multiplied amber over night grass alone
   * turns olive, this keeps it warm like the house windows.
   */
  lanternGround: {
    radiusX: atDensity(22),
    radiusY: atDensity(11),
    colour: 0xffa850,
    strength: 0.22,
    flicker: 0.08,
    flickerSpeed: 1,
  },
  torch: {
    radiusX: atDensity(12),
    radiusY: atDensity(12),
    colour: 0xffa050,
    strength: 0.45,
    flicker: 0.12,
    flickerSpeed: 1.6,
  },
  forge: {
    radiusX: atDensity(18),
    radiusY: atDensity(14),
    colour: 0xff8a40,
    strength: 0.4,
    flicker: 0.15,
    flickerSpeed: 0.9,
  },
} as const satisfies Partial<Record<LightKind, LightLook>>

export type BloomKind = keyof typeof BLOOM_LOOK

/** Texture keys drawn in code (banded pixel shapes). */
export const ATMOSPHERE_TEXTURE = {
  vignette: 'ar-vinheta',
  clouds: 'ar-nuvens',
  bloom: 'ar-brilho',
} as const
