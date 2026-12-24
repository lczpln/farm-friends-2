import { atDensity } from '@ff2/shared'
import { BRIDGE_PIECES } from './depth'

/**
 * The painted water (Lucas 2026-12-24, "Pintura em tudo"): one look for every stream and for the village fountain,
 * laid over atelier's water tiles by a shader. Wide flat bands of a few tones slide past each other and the bank is
 * mirrored as flat shapes. Sizes are world px (art px).
 */
export const WATER_PICTURE = {
  /** The water moves in steps, like the drawn effects, and is painted only then or when the view leaves the picture. */
  stepMs: 1000 / 12,
  /** At least this many frames from one painting to the next: a slow device gives them to the game, not to the water. */
  framesApart: 3,
  /** How far past the view the picture reaches, so a walk repaints it only now and then. */
  marginPx: atDensity(12),
  /** It is painted in upright strips of blocks this size, leaving out those without water. */
  block: { width: atDensity(32), height: atDensity(8) },
  /** The picture grows and shrinks by this much: a pinch must not make a new one every frame. */
  sizeStepPx: atDensity(64),
  /** The shader's clock starts over after this long (s): a phone's floats lose their small steps in large numbers. */
  clockSeconds: 3600,
} as const

/** The water's tones, dark to light, by day; and the same steps under a low sun, violet in the deep and peach on top. */
export const WATER_TONES = {
  day: [0x1b3c56, 0x20496a, 0x285c7c, 0x306683, 0x3f7892, 0x5d92a5, 0x8bb0b8, 0xc3d5d3],
  lowSun: [0x1d2f57, 0x263d6a, 0x334c7c, 0x41598a, 0x6a658f, 0xa57d8c, 0xdba081, 0xf0cda2],
  /** Share of the way to `lowSun` with the sun at its lowest. */
  lowSunShare: 0.8,
  /** What an overcast sky lays on the water, most on the lightest tones. */
  cloud: 0x7d95a0,
  cloudShare: 0.35,
} as const

/**
 * What sets a stream apart from a stone bowl (the village fountain). The bowl has no foam round its column, and in the
 * orange dusk its small patch of water would turn grey, so it is pulled to blue and its rings lie a tone lower.
 */
export const WATER_KINDS = {
  stream: { foam: true, ringTones: 1.6, lowSunRingTones: 1.6, lowSunBlueShare: 0 },
  bowl: { foam: false, ringTones: 1.6, lowSunRingTones: 1, lowSunBlueShare: 0.3 },
} as const
export type WaterKind = (typeof WATER_KINDS)[keyof typeof WATER_KINDS]
export const LOW_SUN_BLUE = 0x1f62d8

/** The bed showing through by the bank. */
export const WATER_SHALLOW = 0x4c7f7a
/** The dashes of light on the ripples: the high sun's, the low sun's and the moon's. */
export const WATER_SPARK = { sun: 0xf4f6ea, lowSun: 0xf0cda4, moon: 0xffffff } as const
/** A mirrored flame, and those that shine through coloured paper (by piece). */
export const WATER_LAMP_LIGHT = 0xffd58a
export const WATER_LAMP_LIGHT_OF: Readonly<Record<string, number>> = { 'lanterna-de-papel': 0xff6a3c }

/** The sun is lowest on the water at these minutes of the day, and its colour is gone `fadeMinutes` before and after. */
export const LOW_SUN = { morning: 6 * 60 + 10, evening: 17 * 60 + 45, fadeMinutes: 110 } as const

/** How many dashes of light there are, 0..1: at midday, how many more under a low sun, and what thins them. */
export const WATER_GLITTER = { midday: 0.5, lowSunMore: 1.2, cloudLess: 0.8, nightShare: 0.7 } as const

/** What the water mirrors. */
export const WATER_MIRROR = {
  /** How often the banks are looked over for what stands there now (ms). */
  scanMs: 400,
  /** Whoever stands this near above the water, or this near beside it, is mirrored in it. */
  reachPx: atDensity(45),
  besidePx: atDensity(20),
  /** Half the width looked at under someone's feet for water, and how finely. */
  bodyHalfPx: atDensity(6),
  probeStepPx: atDensity(3),
  /** The water lies this far below the bank, so the mirror of what stands there starts twice as far down. */
  bankDropPx: atDensity(1),
  /** This far from the bank the wide light bands cross the mirror. */
  farPx: atDensity(44),
  /** A person's mirror starts a little under their feet. */
  feetDropPx: 3,
} as const

/** Where pieces that cross the water meet it, as a line along their frame (px): a point of it and its slope. */
export const MIRROR_FOOT_LINE: Readonly<Record<string, { x: number; y: number; slope: number }>> = {
  ponte_chegada: { x: 103, y: 101, slope: -0.5 },
  ponte_inteira: { x: 47, y: 74, slope: 0.5 },
}

/** Pieces drawn flat on the ground that still stand out of the water. */
export const MIRRORED_FLAT_PIECES: ReadonlySet<string> = new Set([...BRIDGE_PIECES, 'ponte_inteira'])

/** The lamps whose flame shows in the water: what counts as a flame, and its broken column of light. */
export const WATER_LAMP = {
  kinds: ['lantern', 'torch', 'window'],
  /** Half the column's width at its widest. */
  halfWidthPx: 5,
  /** How far down the column the water must reach for the lamp to count. */
  probesPx: [0, 14, 28],
  /** The pool of light lies this far under the mirrored flame. */
  poolBelowPx: atDensity(12),
  /** Lamps the shader lights at once. */
  most: 3,
} as const

/** Rings that spread on the water from the float and from where the fountain's jets fall. */
export const WATER_RINGS = {
  /** Rings the shader draws at once. */
  most: 4,
  startPx: 3,
  /** A ring is full to this share of its life, then faint. */
  fullShare: 0.75,
  faint: 0.6,
  float: { seconds: 1.9, reachPx: atDensity(8), belowPx: 2 },
  bite: { seconds: 0.55, reachPx: atDensity(13), belowPx: 2 },
  jet: { seconds: 1.1, reachPx: atDensity(10), belowPx: 0 },
} as const
/** The water rests this far round the float: the eye reads small things there. */
export const FLOAT_CALM_PX = atDensity(15)

/** The village fountain's piece, and where its jets land in its frame (px). */
export const FOUNTAIN_PIECE = 'chafariz'
export const FOUNTAIN_JETS = [
  { x: 30, y: 38 },
  { x: 66, y: 37 },
] as const
/** The bowl's water draws just over the fountain's stones, under its jets (pieceEffects). */
export const FOUNTAIN_WATER_OVER_PIECE = 0.25
