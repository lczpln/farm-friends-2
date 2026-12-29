import { VILLAGE_PIECE, atDensity } from '@ff2/shared'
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

/** The bed showing through by the bank. */
export const WATER_SHALLOW = 0x4c7f7a

const CLEAN_WATER = { tones: WATER_TONES, shallow: WATER_SHALLOW, glitterShare: 1, foul: false, litter: [] } as const

/**
 * The polluted stream of the Morro (Lucas 2026-12-25): foul enough to say by itself why nobody fishes there. The same
 * steps of light as the clean water, in sludge.
 */
export const FOUL_WATER_TONES = {
  day: [0x181b1a, 0x252b27, 0x343d37, 0x434e45, 0x556153, 0x6e7a69, 0x919b88, 0xc0c6b2],
  lowSun: [0x1e1e1d, 0x2e2f29, 0x40433a, 0x525548, 0x6a6a55, 0x8b8565, 0xb3a57c, 0xdccda2],
} as const
export const FOUL_WATER_SHALLOW = 0x4b4a38

/** What lies on the polluted water. Sizes are world px, shares of the cells of its grid or of the surface, 0..1. */
export const FOUL_WATER = {
  /** The sludge hardly flows: this share of the clean water's pace. */
  pace: 0.4,
  driftPxPerSecond: 4,
  /** Blots of near black mud. */
  sludge: { share: 0.2, colour: 0x14140f, strength: 0.55 },
  /** Clumps of dirty bubbles. */
  foam: {
    cell: { width: atDensity(26), height: atDensity(14) },
    share: 0.4,
    /** Most clumps are near the least size. */
    size: { least: 0.35, most: 1.2 },
    /** Half of what a clump of size 1 takes, its shade too. */
    reach: { width: 21, height: 11 },
    bubbles: 9,
    spreadPx: 3.2,
    turnsPerSecond: 0.03,
    light: 0xcfc596,
    body: 0x988c5e,
    shade: 0x23271f,
  },
  /** Films of oil: few and wide. */
  oil: {
    cell: { width: atDensity(80), height: atDensity(44) },
    share: 0.75,
    longPx: atDensity(24),
    widePx: atDensity(11),
    bankPx: atDensity(4),
    colours: [0x665084, 0x47788c, 0x9c914f, 0x8d5a78],
    strength: 0.62,
  },
  /** How much brighter oil and foam are at night. */
  nightGlow: 0.35,
  /** How much of the mirror is lost in it. */
  mirrorLoss: 0.45,
} as const

/** A piece of litter afloat: its atlas frame, its place (tiles) and how far round it the water is pushed aside (px). */
export interface WaterLitterSpot {
  frame: 'lixo_pneu' | 'lixo_garrafa' | 'lixo_garrafa-virada' | 'lixo_lata'
  at: readonly [u: number, v: number]
  reachPx: number
}

const TYRE_REACH_PX = 22
const SMALL_LITTER_REACH_PX = 15

/**
 * The litter in the Morro's stream (Lucas 2026-12-25): little of it, by the banks and the bridge, or it reads as a dump.
 * Looks only, so it is not in the map: nothing to tap, pick up or walk round.
 */
export const MORRO_LITTER: readonly WaterLitterSpot[] = [
  { frame: 'lixo_lata', at: [4.6, 4.4], reachPx: SMALL_LITTER_REACH_PX },
  { frame: 'lixo_garrafa-virada', at: [3.6, 9.4], reachPx: SMALL_LITTER_REACH_PX },
  { frame: 'lixo_pneu', at: [4.4, 13.4], reachPx: TYRE_REACH_PX },
  { frame: 'lixo_garrafa', at: [5.6, 16.6], reachPx: SMALL_LITTER_REACH_PX },
  { frame: 'lixo_lata', at: [4.5, 16.2], reachPx: SMALL_LITTER_REACH_PX },
  { frame: 'lixo_garrafa-virada', at: [4.6, 26.2], reachPx: SMALL_LITTER_REACH_PX },
  { frame: 'lixo_pneu', at: [5.4, 31.4], reachPx: TYRE_REACH_PX },
  { frame: 'lixo_garrafa', at: [3.2, 36.4], reachPx: SMALL_LITTER_REACH_PX },
]

/** How litter lies in the water. */
export const WATER_LITTER = {
  /** Pieces the shader parts the water round at once. */
  most: 5,
  /** Over the painted water, under the shadows of the banks. */
  overWater: 0.1,
  /** Foam and oil are bent round it out to this many times its reach. */
  bendReach: 2.5,
  /** It sinks and rises by this much, each piece at its own beat. */
  bobPx: 1,
  bobSeconds: 2.6,
} as const

/**
 * What sets a stream apart from a stone bowl (the village fountain). The bowl has no foam round its column, and in the
 * orange dusk its small patch of water would turn grey, so it is pulled to blue and its rings lie a tone lower.
 */
export const WATER_KINDS = {
  stream: { ...CLEAN_WATER, foam: true, ringTones: 1.6, lowSunRingTones: 1.6, lowSunBlueShare: 0 },
  bowl: { ...CLEAN_WATER, foam: false, ringTones: 1.6, lowSunRingTones: 1, lowSunBlueShare: 0.3 },
  /** The polluted stream: sludge takes little light. */
  foul: {
    tones: FOUL_WATER_TONES,
    shallow: FOUL_WATER_SHALLOW,
    glitterShare: 0.15,
    foul: true,
    litter: MORRO_LITTER,
    foam: false,
    ringTones: 1.6,
    lowSunRingTones: 1.6,
    lowSunBlueShare: 0,
  },
} as const
type CustomDaylight = Omit<typeof WATER_TONES, 'day'> & {
  readonly day: readonly [number, number, number, number, number, number, number, number]
}
export type WaterKind =
  | (typeof WATER_KINDS)[keyof typeof WATER_KINDS]
  | (Omit<typeof WATER_KINDS.bowl, 'tones'> & { readonly tones: CustomDaylight })
export const LOW_SUN_BLUE = 0x1f62d8

/** The dashes of light on the ripples: the high sun's, the low sun's and the moon's. */
export const WATER_SPARK = { sun: 0xf4f6ea, lowSun: 0xf0cda4, moon: 0xffffff } as const
/** A mirrored flame, and those that shine through coloured paper (by piece). */
export const WATER_LAMP_LIGHT = 0xffd58a
export const WATER_LAMP_LIGHT_OF: Readonly<Record<string, number>> = { 'lanterna-de-papel': 0xff6a3c }

/** The sun is lowest on the water at these minutes of the day, and its colour is gone `fadeMinutes` before and after. */
export const LOW_SUN = { morning: 6 * 60 + 10, evening: 17 * 60 + 45, fadeMinutes: 110 } as const

/** How many dashes of light there are, 0..1: at midday, how many more under a low sun, and what thins them;
 * at night the share the darkest sky leaves and what a full moon makes of them. */
export const WATER_GLITTER = { midday: 0.5, lowSunMore: 1.2, cloudLess: 0.8, darkNight: 0.15, moonlit: 0.95 } as const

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
export const FOUNTAIN_PIECE = VILLAGE_PIECE.fountain
export const FOUNTAIN_JETS = [
  { x: 30, y: 38 },
  { x: 66, y: 37 },
] as const
/** The bowl's water draws just over the fountain's stones, under its jets (pieceEffects). */
export const FOUNTAIN_WATER_OVER_PIECE = 0.25
