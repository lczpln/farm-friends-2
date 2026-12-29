import { atDensity } from '@ff2/shared'
import { EFFECT, type EffectArt } from './effects'

/**
 * Runtime light (critic + Lucas, 2026-12-09, step 1 of the beauty pass). Atelier paints the sun into every asset;
 * on top of that the world is multiplied by a light map (up to twice its brightness): the sky's colour for the hour, plus warm light
 * pools that open at dusk on windows, lanterns and forges. The HUD and bubbles sit above it and are never tinted.
 */

/** One point of the day's colour ramp: at `minute` past Brasília midnight the world is multiplied by `colour`. */
export interface DaylightKey {
  minute: number
  colour: number
  /** How strongly the night lights shine at this time, 0 (off) to 1 (full). */
  lights: number
  /**
   * How much brighter the light makes each channel (0xRRGGBB, 0 = none, 0xff = twice as bright): a low sun glows
   * rather than only tinting, or the green grass turns to mud under an orange multiply.
   */
  glow: number
  /** The key under a full moon in a clear sky, for the hours the moon lights; `colour` and `glow` are then its darkest. */
  moonlit?: { colour: number; glow: number }
}

const at = (hour: number, minute = 0): number => hour * 60 + minute

/** White multiplies nothing: the art as atelier drew it. */
export const DAYLIGHT_NEUTRAL = 0xffffff
/**
 * The darkest night, no moon behind heavy clouds: a dark, saturated blue (critic: a paler blue over yellow-green grass
 * reads as olive mud) with a glow of its own, a little more light, most of it blue, so the dark is never mud.
 */
export const DARK_NIGHT = { colour: 0x2e3a74, glow: 0x2c3444 } as const
/** The brightest, a full moon in a clear sky (Lucas 2026-12-26: nights of different brightness): silver blue. */
export const MOONLIT_NIGHT = { colour: 0x6a8ad8, glow: 0x344e70 } as const
/** The moonlight (0..1, DARK_NIGHT to MOONLIT_NIGHT) a clear night has from its stars alone; the lit moon adds the rest. */
export const STARLIGHT = 0.15
/** The least moonlight of any night: rain and storms never take fences, plots and paths out of sight (critic 2026-12-26). */
export const DIMMEST_MOONLIGHT = 0.07
/** Rooms are lit by their lamps: their night is the same under every moon. */
export const ROOM_MOONLIGHT = 0.24

/**
 * The day's colour ramp, in order, interpolated linearly between keys and wrapping at midnight: golden morning,
 * neutral midday, orange late afternoon, a short golden dusk (warm grass and paths, critic 2026-12-11) fading through rose-lilac, a blue night
 * as dark as its moon and clouds make it. Fixed hours (no seasons yet).
 */
export const DAYLIGHT_KEYS: readonly DaylightKey[] = [
  { minute: at(0), ...DARK_NIGHT, moonlit: MOONLIT_NIGHT, lights: 1 },
  { minute: at(4, 30), ...DARK_NIGHT, moonlit: MOONLIT_NIGHT, lights: 1 },
  { minute: at(5, 30), colour: 0xb894c4, lights: 0.6, glow: 0x351635 },
  { minute: at(6, 30), colour: 0xffeee8, lights: 0, glow: 0x09000d },
  { minute: at(9), colour: 0xfff8f4, lights: 0, glow: 0 },
  { minute: at(11), colour: DAYLIGHT_NEUTRAL, lights: 0, glow: 0 },
  { minute: at(15), colour: DAYLIGHT_NEUTRAL, lights: 0, glow: 0 },
  { minute: at(16, 30), colour: 0xfff6ec, lights: 0, glow: 0x160b04 },
  { minute: at(17, 30), colour: 0xffe4d0, lights: 0.2, glow: 0x3e1a0d },
  { minute: at(18, 30), colour: 0xf0b47e, lights: 0.6, glow: 0x4b2316 },
  { minute: at(19), colour: 0xa890b0, lights: 0.85, glow: 0x351f35 },
  { minute: at(19, 45), ...DARK_NIGHT, moonlit: MOONLIT_NIGHT, lights: 1 },
]

/** One point of a screen scene's sky ramp: at `minute` its sky band is multiplied from `top` down to `horizon`. */
export interface SkyLightKey {
  minute: number
  top: number
  horizon: number
}

/**
 * A screen scene's sky has its own light instead of the world's (critic r1 on the farm-creation talk: the world's warm
 * multiply turned the sky olive at dusk): light orange at the horizon rising to blue-violet at dusk, a pink dawn, a
 * deep blue night, untouched by day. Same hours as DAYLIGHT_KEYS.
 */
export const SKY_LIGHT_KEYS: readonly SkyLightKey[] = [
  { minute: at(0), top: 0x2c3870, horizon: 0x4a5a94 },
  { minute: at(4, 30), top: 0x2c3870, horizon: 0x4a5a94 },
  { minute: at(5, 30), top: 0x8a7ab8, horizon: 0xf0b0a0 },
  { minute: at(6, 30), top: 0xe8e4f4, horizon: 0xffe0c8 },
  { minute: at(9), top: DAYLIGHT_NEUTRAL, horizon: DAYLIGHT_NEUTRAL },
  { minute: at(15), top: DAYLIGHT_NEUTRAL, horizon: DAYLIGHT_NEUTRAL },
  { minute: at(16, 30), top: 0xf2eefc, horizon: 0xfff0dc },
  { minute: at(17, 30), top: 0xb4aee0, horizon: 0xffc898 },
  { minute: at(18, 30), top: 0x7468b0, horizon: 0xe89c80 },
  { minute: at(19, 45), top: 0x2c3870, horizon: 0x4a5a94 },
]
/** The sky band is lit in this many hard steps from the horizon up (pixel art: no smooth gradient). */
export const SKY_LIGHT_BANDS = 6
/** Rows of checker dither where two sky bands meet, and the dither strip's texture (wider than any screen). */
export const SKY_DITHER_ROWS = atDensity(1)
export const SKY_DITHER_WIDTH = 2048
export const SKY_DITHER_KEY = 'sky-dither'
/** A screen scene's low-sun glow, as a share of the farm's: the ground warms to peach instead of mustard (critic r1). */
export const SCREEN_GLOW_SHARE = 0.15

/** Above every y-sorted world sprite and the farmer's ghost, under names, bubbles and the HUD. */
export const LIGHT_MAP_DEPTH = 750_000
/** The share a light is written at in the light map, whose blend doubles it: room for lamps brighter than the art. */
export const LIGHT_MAP_SHARE = 0.5
/** The light reaches this many screen px past the view, so a camera shake never uncovers an unlit edge. */
export const LIGHT_SHAKE_PAD = atDensity(3)

/** How a light looks: its pool's radii (art px; ry < rx lies on the ground), colour, strength and flicker. */
export interface LightLook {
  radiusX: number
  radiusY: number
  colour: number
  /** The light added at the pool's heart (1 = the art's own brightness), before the hour's `lights` scales it. */
  strength: number
  /** 0 = steady (a window); a flame wavers its strength by up to this share. */
  flicker: number
  /** How fast the flame wavers, times FLICKER_HZ: a forge breathes slowly, a lantern's small flame quicker. */
  flickerSpeed: number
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

/** Fireflies' cold lime light: the porch jar's (#206), a slow breath rather than a flame. */
const FIREFLY_POOL = { colour: 0xc6e858, flicker: 0.05, flickerSpeed: 0.3 }

/** Electric bulbs: they never flicker. */
const STEADY = { flicker: 0, flickerSpeed: 1 }
const CRYSTAL_LAMP = { strength: 1, flicker: 0.05, flickerSpeed: 0.3 }
const GARLAND_BULB = { ...STEADY, radiusX: atDensity(8.5), radiusY: atDensity(7.5), strength: 0.95 }

const CHAPEL_CANDLES = { colour: 0xffb000, strength: 0.66, flicker: 0, flickerSpeed: 1 }

const LAMP_POOL = {
  radiusX: atDensity(36),
  radiusY: atDensity(18),
  colour: 0xffa050,
  flicker: 0.05,
  flickerSpeed: 1.4,
}

/** What the gem rocks' lights share: on the vein only the crystals light up, never the stone, which must read as brown. */
const GEM_VEIN_GLOW = {
  radiusX: atDensity(5),
  radiusY: atDensity(5),
  strength: 0.8,
  flicker: 0.08,
  flickerSpeed: 0.3,
} as const
/** ...and the pool on the floor in front of the rock, which is what one sees from far. */
const GEM_GROUND_GLOW = {
  radiusX: atDensity(22),
  radiusY: atDensity(10),
  strength: 0.85,
  flicker: 0.08,
  flickerSpeed: 0.3,
} as const

/** What the deep mine's crystals share; each gem adds its colour. */
const CRYSTAL_GLOW = {
  radiusX: atDensity(44),
  radiusY: atDensity(34),
  strength: 0.45,
  flicker: 0.05,
  flickerSpeed: 0.3,
} as const

export const LIGHT_LOOK = {
  /** Ana's pufferfish lantern. A warm spill on the board, leaving the eyes dark. */
  pufferLamp: {
    radiusX: atDensity(19),
    radiusY: atDensity(18),
    colour: 0xffae58,
    strength: 0.58,
    flicker: 0,
    flickerSpeed: 1,
  },
  /** The glass of a lit window: a small warm glow around the pane. */
  window: {
    radiusX: atDensity(14),
    radiusY: atDensity(14),
    colour: 0xffc470,
    strength: 0.85,
    flicker: 0,
    flickerSpeed: 1,
  },
  /**
   * The restored chapel's glass by candlelight: gold, never white, on walls so pale that a house window's glow would
   * burn out (critic 2026-12-27). The nave's windows are tall, the facade's is round.
   */
  chapelWindow: { ...CHAPEL_CANDLES, radiusX: atDensity(11), radiusY: atDensity(17) },
  chapelOculus: { ...CHAPEL_CANDLES, radiusX: atDensity(10), radiusY: atDensity(10) },
  /** The light a window or a door throws on the ground in front of the house. */
  groundPool: {
    radiusX: atDensity(40),
    radiusY: atDensity(20),
    colour: 0xf09a48,
    strength: 0.85,
    flicker: 0,
    flickerSpeed: 1,
  },
  /** A wall lantern or a street lamp: a bright flame with a wide pool. */
  lantern: {
    radiusX: atDensity(16),
    radiusY: atDensity(16),
    colour: 0xffb068,
    strength: 1,
    flicker: 0.05,
    flickerSpeed: 1.4,
  },
  /** A lantern's weaker pool on the ground below it (amber: yellow over green grass turns mustard). */
  lanternGround: {
    radiusX: atDensity(26),
    radiusY: atDensity(13),
    colour: 0xffa050,
    strength: 0.8,
    flicker: 0.08,
    flickerSpeed: 1,
  },
  /**
   * A stall's lamp (#756): a small flame, so the awning over it is not burnt out, and its light down the front, on the
   * goods and the sign. Pools only, no light of the pieces' shader: a view of the trail may hold many open stalls.
   */
  stallFlame: {
    radiusX: atDensity(11),
    radiusY: atDensity(11),
    colour: 0xffb868,
    strength: 1.2,
    flicker: 0.05,
    flickerSpeed: 1.4,
  },
  stallFront: {
    radiusX: atDensity(23),
    radiusY: atDensity(17),
    colour: 0xffc890,
    strength: 0.8,
    flicker: 0.05,
    flickerSpeed: 1.4,
  },
  /** A street lamp's circle of light on the ground: wide and strong enough to read as a lit circle. */
  lampGround: { ...LAMP_POOL, strength: 1.3 },
  /** The same circle on grass, a quarter weaker: green takes the lamp to lime, brighter than its own glass (critic). */
  lampGrass: { ...LAMP_POOL, strength: 0.975 },
  /** The farmer's own small warm light at night (about two tiles across), so night work stays readable. */
  carried: {
    radiusX: atDensity(64),
    radiusY: atDensity(32),
    colour: 0xffc890,
    strength: 0.55,
    flicker: 0,
    flickerSpeed: 1,
  },
  /** The light a lit window throws on the ground under it: small and low, so a house reads as lived in. */
  windowGround: {
    radiusX: atDensity(20),
    radiusY: atDensity(10),
    colour: 0xffa050,
    strength: 0.5,
    flicker: 0,
    flickerSpeed: 1,
  },
  /** A forge's warm spill on the ground and the anvil around it (about two tiles): the village's brightest light. */
  forgeGround: {
    radiusX: atDensity(64),
    radiusY: atDensity(32),
    colour: 0xff9a50,
    strength: 0.8,
    flicker: 0.15,
    flickerSpeed: 0.9,
  },
  /** A mine torch's flame (#180): a restless orange flame, quicker than a forge. */
  torch: {
    radiusX: atDensity(18),
    radiusY: atDensity(18),
    colour: 0xffa050,
    strength: 1,
    flicker: 0.12,
    flickerSpeed: 1.6,
  },
  /** A mine torch's circle on the stone floor: the light a miner works by, about two tiles across. */
  torchGround: {
    radiusX: atDensity(72),
    radiusY: atDensity(36),
    colour: 0xff9040,
    strength: 1.3,
    flicker: 0.1,
    flickerSpeed: 1.6,
  },
  /** The first mine floor's daylight down the way in (#180): a cool, pale, steady patch round the hole... */
  shaftDaylight: {
    radiusX: atDensity(64),
    radiusY: atDensity(32),
    colour: 0xc4dcff,
    strength: 1,
    flicker: 0,
    flickerSpeed: 1,
  },
  /** ...and its bright middle right under the mouth, so it reads as light falling from above (critic). */
  shaftDaylightCore: {
    radiusX: atDensity(34),
    radiusY: atDensity(17),
    colour: 0xe4eeff,
    strength: 1,
    flicker: 0,
    flickerSpeed: 1,
  },
  /**
   * The cold light leaking from the passage rock's crack (#183): a small blue-white glow that breathes slowly, so the
   * one rock that opens the way down reads in the dark among the torches' orange.
   */
  passageCrack: {
    radiusX: atDensity(20),
    radiusY: atDensity(24),
    colour: 0xcfe6ff,
    strength: 0.9,
    flicker: 0.06,
    flickerSpeed: 0.35,
  },
  /** ...and its faint cold spill on the floor in front of the rock. */
  passageCrackGround: {
    radiusX: atDensity(34),
    radiusY: atDensity(17),
    colour: 0xa8ccf0,
    strength: 0.45,
    flicker: 0.04,
    flickerSpeed: 0.35,
  },
  /** The deep mine's crystals (floors 16 to 30): a faint steady light of the gem's colour on the wall round them. */
  amethystGlow: { ...CRYSTAL_GLOW, colour: 0xb070ff },
  topazGlow: { ...CRYSTAL_GLOW, colour: 0xe09488, strength: 0.35 },
  /** The grotto has fewer torches: its crystals light more. */
  diamondGlow: { ...CRYSTAL_GLOW, colour: 0x70c8ff, strength: 0.75 },
  /** The crystals in a gem rock and the floor before it, so a gem is found in the dark before its glint blinks. */
  amethystVein: { ...GEM_VEIN_GLOW, colour: 0xc48cff },
  topazVein: { ...GEM_VEIN_GLOW, colour: 0xffa080 },
  diamondVein: { ...GEM_VEIN_GLOW, colour: 0x90c8e8, strength: 0.5 },
  amethystGround: { ...GEM_GROUND_GLOW, colour: 0xa060ff },
  topazGround: { ...GEM_GROUND_GLOW, colour: 0xff8058, strength: 1 },
  diamondGround: { ...GEM_GROUND_GLOW, colour: 0x58b8ff },
  /** The gate's Christmas garland: each bulb in its own colour, for the night takes the light of a lit pixel too... */
  bulbAmber: { ...GARLAND_BULB, colour: 0xffc850 },
  bulbRed: { ...GARLAND_BULB, colour: 0xff5a40 },
  bulbBlue: { ...GARLAND_BULB, colour: 0x58b0ff },
  /** ...the wreath's ring of golden ones, and what they all throw on the leaf and the ground. */
  wreathRing: { ...STEADY, radiusX: atDensity(12), radiusY: atDensity(11), colour: 0xffc868, strength: 0.7 },
  wreathGround: { ...STEADY, radiusX: atDensity(20), radiusY: atDensity(14), colour: 0xffb45c, strength: 0.6 },
  /** The carranca's eyes on the gate, each a small point, and their halo on its brow... */
  eye: { ...STEADY, radiusX: atDensity(3.5), radiusY: atDensity(3), colour: 0xffe070, strength: 1 },
  eyesHalo: { ...STEADY, radiusX: atDensity(12), radiusY: atDensity(9), colour: 0xffb030, strength: 0.35 },
  /** ...and the crystal lamp's gem, with what it throws on the ground. */
  crystalLamp: { ...CRYSTAL_LAMP, radiusX: atDensity(20), radiusY: atDensity(20), colour: 0x4a30ff },
  crystalLampGround: { ...CRYSTAL_LAMP, radiusX: atDensity(38), radiusY: atDensity(18), colour: 0x4634ff },
  /** The porch jar's fireflies on the boards and the wall, by how many wait in it (#206)... */
  jarFew: { ...FIREFLY_POOL, radiusX: atDensity(21), radiusY: atDensity(12), strength: 0.5 },
  jarSome: { ...FIREFLY_POOL, radiusX: atDensity(31), radiusY: atDensity(18), strength: 0.7 },
  jarFull: { ...FIREFLY_POOL, radiusX: atDensity(45), radiusY: atDensity(25), strength: 0.95 },
  /** ...and under them all as they fly round the farmer: steady, for it moves every frame. */
  jarFlock: { ...FIREFLY_POOL, radiusX: atDensity(36), radiusY: atDensity(23), strength: 0.75, flicker: 0 },
  /** A forge's mouth: a strong, red, restless light. */
  forge: {
    radiusX: atDensity(36),
    radiusY: atDensity(26),
    colour: 0xff8a40,
    strength: 1,
    flicker: 0.15,
    flickerSpeed: 0.9,
  },
} as const satisfies Record<string, LightLook>

export type LightKind = keyof typeof LIGHT_LOOK

/**
 * A house's own light. The light map lies over the whole picture, so what stands in front of a window would light up as
 * if on fire (critic 2026-12-28, the silo's roof): the glow on the `glass` shrinks until it clears that piece, and the
 * light on the `ground` stays out only when its middle is behind one, as a pool runs round what stands in it.
 */
export const HOUSE_LIGHTS: Readonly<Partial<Record<LightKind, 'glass' | 'ground'>>> = {
  window: 'glass',
  chapelWindow: 'glass',
  chapelOculus: 'glass',
  windowGround: 'ground',
  groundPool: 'ground',
}

/** A light on a piece: where it shines, in art px from the piece's foot (its atlas pivot), and what it is. */
export interface PieceLight {
  kind: LightKind
  x: number
  y: number
}

/** The street lamp's hanging lantern glass, art px from the `poste` foot (the ground under it is LAMP_GROUND_Y). */
const LAMP_GLASS_X = 12
const LAMP_GLASS_Y = -33
const LAMP_GROUND_Y = 6
/** The vein of a small and of a big rock, art px from the foot. */
const SMALL_VEIN = { x: 3, y: -8 } as const
const BIG_VEIN = { x: -4, y: -36 } as const
/** The floor right in front of a small and of a big gem rock, art px from the foot. */
const SMALL_ROCK_FOOT = { x: 2, y: 9 } as const
const BIG_ROCK_FOOT = { x: 0, y: 20 } as const
/** A gem rock's two lights: on its crystals and on the floor before it. */
const gemRockLights = (
  gem: 'amethyst' | 'topaz' | 'diamond',
  vein: { x: number; y: number },
  foot: { x: number; y: number },
): { kind: LightKind; x: number; y: number }[] => [
  { kind: `${gem}Vein`, ...vein },
  { kind: `${gem}Ground`, ...foot },
]
/** The middle of a tall crystal cluster, art px from its foot. */
const CRYSTAL_GLOW_Y = -22
/** The torch's flame, art px from the `tocha` foot, and its circle on the floor a little in front of the cairn. */
const TORCH_FLAME_X = 0
const TORCH_FLAME_Y = -45
const TORCH_GROUND_Y = 4
/** The open mine mouth's two lanterns on its posts, art px from the `mina-boca` foot (#184), and the ground under each. */
const MOUTH_LANTERNS: readonly (readonly [x: number, y: number, groundY: number])[] = [
  [-35, -20, 25],
  [20, -15, 29],
]
/** The warm far end painted inside the open mouth (mina-boca.py GLOW_STEPS), art px from the `mina-boca` foot. */
const TUNNEL_GLOW_X = -5
const TUNNEL_GLOW_Y = 5
/** The middle of the passage rock's crack, art px from the `pedra-passagem` foot, and the floor in front of it. */
const PASSAGE_CRACK_X = 2
const PASSAGE_CRACK_Y = -32
const PASSAGE_GROUND_Y = 6

/**
 * The lights each piece (atlas frame) carries, measured on its drawing (density 2 art px from the pivot).
 * Add a piece here when its art lands.
 */
export const PIECE_LIGHTS: Readonly<Record<string, readonly PieceLight[]>> = {
  oratorio: [
    { kind: 'window', x: 0, y: -55 },
    { kind: 'windowGround', x: 0, y: 0 },
  ],
  // Hung under the awning of a stall on the trail (#756): on the goods below it and the grass before the counter.
  'lampiao-banca': [
    { kind: 'stallFlame', x: 0, y: -8 },
    { kind: 'stallFront', x: -12, y: 26 },
    { kind: 'lanternGround', x: -4, y: 53 },
  ],
  // Stands on the ground: the flame low in its glass, the pool round its base.
  lampiao: [
    { kind: 'lantern', x: 0, y: -10 },
    { kind: 'lanternGround', x: 0, y: 4 },
  ],
  'lanterna-de-papel': [
    { kind: 'lantern', x: 0, y: -42 },
    { kind: 'lanternGround', x: 0, y: 4 },
  ],
  'arvore-de-natal': [
    { kind: 'window', x: 0, y: -54 },
    { kind: 'windowGround', x: 0, y: 3 },
  ],
  // On the farm's gate, from the foot of the side it is tied to. The São João balloon hangs from its hoop...
  'porteira-sao-joao': [
    { kind: 'lantern', x: -5, y: -47 },
    { kind: 'lanternGround', x: -6, y: 12 },
  ],
  // ...and the garland has three bulbs, with the wreath under them.
  'porteira-natal': [
    { kind: 'bulbAmber', x: -22, y: -36 },
    { kind: 'bulbRed', x: -15, y: -33 },
    { kind: 'bulbBlue', x: 2, y: -27 },
    { kind: 'wreathRing', x: -6, y: -6 },
    { kind: 'wreathGround', x: -6, y: -8 },
  ],
  // What stands on a post is given from the left one (`GATE_POSTS_APART` to the other).
  'porteira-carranca': [
    { kind: 'eyesHalo', x: -18, y: -63 },
    { kind: 'eye', x: -24, y: -64 },
    { kind: 'eye', x: -13, y: -64 },
  ],
  'porteira-lampiao': [
    { kind: 'crystalLamp', x: -18, y: -54 },
    { kind: 'crystalLampGround', x: -22, y: 2 },
  ],
  // In the farmhouse: the bedroom's window, and the kitchen's over the sink with its light on the boards before it.
  janela: [
    { kind: 'window', x: 0, y: -39 },
    { kind: 'windowGround', x: 24, y: 12 },
  ],
  'cozinha-parede': [
    { kind: 'window', x: 140, y: -78 },
    { kind: 'windowGround', x: 102, y: -6 },
  ],
  'casa-pedra': [
    { kind: 'window', x: -68, y: -92 },
    { kind: 'window', x: -76, y: -30 },
    { kind: 'window', x: -34, y: -22 },
    { kind: 'window', x: 61, y: -50 },
    { kind: 'lantern', x: -112, y: -50 },
    { kind: 'lanternGround', x: -112, y: 6 },
    { kind: 'groundPool', x: -78, y: 22 },
  ],
  // The coop and the barn by size: each window, then the light before the front ones and along the side wall.
  galinheiro_4: [
    { kind: 'window', x: -53, y: -50 },
    { kind: 'window', x: 12, y: -19 },
    { kind: 'window', x: 60, y: -28 },
    { kind: 'windowGround', x: -66, y: 6 },
    { kind: 'windowGround', x: 0, y: 38 },
    { kind: 'windowGround', x: 72, y: 32 },
  ],
  galinheiro_8: [
    { kind: 'window', x: -61, y: -53 },
    { kind: 'window', x: 19, y: -13 },
    { kind: 'window', x: 76, y: -19 },
    { kind: 'windowGround', x: -74, y: 4 },
    { kind: 'windowGround', x: 8, y: 44 },
    { kind: 'windowGround', x: 88, y: 38 },
  ],
  galinheiro_12: [
    { kind: 'window', x: -69, y: -58 },
    { kind: 'window', x: 28, y: -11 },
    { kind: 'window', x: 92, y: -11 },
    { kind: 'window', x: 126, y: -29 },
    { kind: 'windowGround', x: -82, y: -2 },
    { kind: 'windowGround', x: 16, y: 46 },
    { kind: 'groundPool', x: 121, y: 38 },
  ],
  'celeiro-animais_4': [
    { kind: 'window', x: -67, y: -64 },
    { kind: 'window', x: 26, y: -17 },
    { kind: 'window', x: 64, y: -21 },
    { kind: 'window', x: 95, y: -36 },
    { kind: 'windowGround', x: -82, y: -2 },
    { kind: 'windowGround', x: 14, y: 42 },
    { kind: 'groundPool', x: 92, y: 36 },
  ],
  'celeiro-animais_8': [
    { kind: 'window', x: -75, y: -67 },
    { kind: 'window', x: 35, y: -14 },
    { kind: 'window', x: 80, y: -14 },
    { kind: 'window', x: 110, y: -28 },
    { kind: 'window', x: 140, y: -43 },
    { kind: 'windowGround', x: -90, y: -8 },
    { kind: 'windowGround', x: 22, y: 47 },
    { kind: 'groundPool', x: 122, y: 37 },
  ],
  'celeiro-animais_12': [
    { kind: 'window', x: -82, y: -71 },
    { kind: 'window', x: 43, y: -10 },
    { kind: 'window', x: 95, y: -5 },
    { kind: 'window', x: 127, y: -20 },
    { kind: 'window', x: 156, y: -35 },
    { kind: 'window', x: 187, y: -50 },
    { kind: 'windowGround', x: -96, y: -12 },
    { kind: 'windowGround', x: 30, y: 51 },
    { kind: 'groundPool', x: 122, y: 52 },
    { kind: 'groundPool', x: 183, y: 22 },
  ],
  // Up in the tree: its light falls on the boards of the porch, not on the ground far below.
  'casa-na-arvore': [
    { kind: 'window', x: -7, y: -96 },
    { kind: 'windowGround', x: -18, y: -66 },
  ],
  // White walls, as the village's chapel: candlelight, or a house window's glow would burn them out.
  'capela-de-quintal': [
    { kind: 'chapelOculus', x: -40, y: -57 },
    { kind: 'chapelWindow', x: 17, y: -15 },
    { kind: 'chapelWindow', x: 40, y: -30 },
    { kind: 'chapelWindow', x: 64, y: -45 },
    { kind: 'groundPool', x: 52, y: 30 },
  ],
  'moinho-de-vento': [
    { kind: 'chapelOculus', x: 10, y: -88 },
    { kind: 'chapelOculus', x: -40, y: -39 },
    { kind: 'chapelOculus', x: 6, y: -25 },
    { kind: 'chapelOculus', x: 46, y: -40 },
    { kind: 'windowGround', x: 8, y: 38 },
  ],
  // Vila do Sino: the ruins (capela, torre, coreto) stay dark until they are restored.
  capela_restaurada: [
    // In the order they are lit as the chapel is restored, each window with its light on the grass.
    { kind: 'chapelOculus', x: -81, y: -92 },
    { kind: 'chapelWindow', x: 44, y: -33 },
    { kind: 'windowGround', x: 58, y: 46 },
    { kind: 'chapelWindow', x: 95, y: -59 },
    { kind: 'windowGround', x: 109, y: 20 },
  ],
  venda: [
    { kind: 'window', x: 98, y: -52 },
    { kind: 'window', x: -109, y: -34 },
    { kind: 'window', x: -71, y: -27 },
    { kind: 'window', x: -28, y: 5 },
    { kind: 'groundPool', x: -80, y: 30 },
    { kind: 'windowGround', x: -118, y: -2 },
    { kind: 'windowGround', x: -36, y: 26 },
  ],
  forja: [
    { kind: 'window', x: -30, y: -31 },
    { kind: 'window', x: -69, y: -27 },
    { kind: 'forge', x: 55, y: 5 },
    { kind: 'forgeGround', x: 55, y: 24 },
    { kind: 'windowGround', x: -48, y: 26 },
    { kind: 'windowGround', x: -78, y: 6 },
  ],
  carpintaria: [
    { kind: 'window', x: -50, y: -69 },
    { kind: 'window', x: 17, y: 2 },
    { kind: 'groundPool', x: -62, y: 23 },
    { kind: 'windowGround', x: 26, y: 30 },
  ],
  'casa-ana': [
    { kind: 'window', x: -71, y: -46 },
    { kind: 'window', x: -31, y: -15 },
    { kind: 'window', x: -6, y: -3 },
    { kind: 'groundPool', x: -84, y: 14 },
    { kind: 'windowGround', x: -45, y: 24 },
    { kind: 'windowGround', x: -16, y: 34 },
  ],
  // The lantern on the post by the open door, the loft's window and the side one.
  estabulo: [
    { kind: 'lantern', x: -18, y: -8 },
    { kind: 'lanternGround', x: -24, y: 32 },
    { kind: 'window', x: 66, y: 0 },
    { kind: 'window', x: 66, y: -37 },
    { kind: 'windowGround', x: 80, y: 40 },
  ],
  'casa-cedinho': [
    { kind: 'window', x: -58, y: -48 },
    { kind: 'window', x: 62, y: -16 },
    { kind: 'window', x: -18, y: -12 },
    { kind: 'lantern', x: -78, y: -43 },
    { kind: 'lantern', x: -43, y: 1 },
    { kind: 'lanternGround', x: -43, y: 8 },
    { kind: 'groundPool', x: -95, y: 18 },
    { kind: 'windowGround', x: 70, y: 34 },
  ],
  // A mine torch (#180): its flame over the wrapped head and its circle on the floor round the cairn.
  // The gem rocks' crystals (rocha.json's vein stamps).
  'rocha_pequena-ametista': gemRockLights('amethyst', SMALL_VEIN, SMALL_ROCK_FOOT),
  'rocha_pequena-topazio': gemRockLights('topaz', SMALL_VEIN, SMALL_ROCK_FOOT),
  'rocha_pequena-diamante': gemRockLights('diamond', SMALL_VEIN, SMALL_ROCK_FOOT),
  'rocha_grande-ametista': gemRockLights('amethyst', BIG_VEIN, BIG_ROCK_FOOT),
  'rocha_grande-topazio': gemRockLights('topaz', BIG_VEIN, BIG_ROCK_FOOT),
  'rocha_grande-diamante': gemRockLights('diamond', BIG_VEIN, BIG_ROCK_FOOT),
  // The deep mine's tall crystals; the low ones only catch that light.
  'zona-mina-ametista': [{ kind: 'amethystGlow', x: 0, y: CRYSTAL_GLOW_Y }],
  'zona-mina-topazio': [{ kind: 'topazGlow', x: 0, y: CRYSTAL_GLOW_Y }],
  'zona-mina-diamante': [{ kind: 'diamondGlow', x: 0, y: CRYSTAL_GLOW_Y }],
  // The passage rock's crack (#183); the open stair (`pedra-passagem_quebrada`) has none.
  'pedra-passagem': [
    { kind: 'passageCrack', x: PASSAGE_CRACK_X, y: PASSAGE_CRACK_Y },
    { kind: 'passageCrackGround', x: 0, y: PASSAGE_GROUND_Y },
  ],
  tocha: [
    { kind: 'torch', x: TORCH_FLAME_X, y: TORCH_FLAME_Y },
    { kind: 'torchGround', x: 0, y: TORCH_GROUND_Y },
  ],
  // The low flame above the logs and a smaller pool just beyond the ring of stones (#286).
  fogueira: [
    { kind: 'torch', x: -2, y: -20 },
    { kind: 'lampGround', x: 0, y: 3 },
  ],
  // A Lavra's open mouth (#184): a lantern on each post; the boarded mouth's (`mina-boca_fechada`) are out.
  'mina-boca': [
    ...MOUTH_LANTERNS.flatMap(([x, y, groundY]): PieceLight[] => [
      { kind: 'lantern', x, y },
      // As wide as a street lamp's circle: the mouth is the yard's main light (critic r1).
      { kind: 'lampGround', x, y: groundY },
    ]),
    // The lamplight painted far down the open tunnel, kept warm through the night tint.
    { kind: 'window', x: TUNNEL_GLOW_X, y: TUNNEL_GLOW_Y },
  ],
  // The village's street lamp: the lit lantern on top, its pool round the foot.
  poste: [
    { kind: 'lantern', x: LAMP_GLASS_X, y: LAMP_GLASS_Y },
    { kind: 'lampGround', x: LAMP_GLASS_X, y: LAMP_GROUND_Y },
  ],
}

/** The farmer's light sits this far above the foot (art px), around the hands. */
export const CARRIED_LIGHT_LIFT = atDensity(8)

/** Debug builds only: `?hora=21` or `?hora=21:30` shows that Brasília hour's light (proofs and checks). */
export const LIGHT_HOUR_QUERY = 'hora'
/** Debug builds only: `?lua=cheia` shows the night under that phase of the moon (MOON_PHASES). */
export const MOON_QUERY = 'lua'

/**
 * Effects a piece shows only while the lamps are lit (a lamp caught in the fountain's water, critic 2026-12-10),
 * laid on the piece's foot like PIECE_LOOP_EFFECTS. Shown when the lamps' strength reaches LAMPS_LIT_FROM.
 */
export const PIECE_NIGHT_EFFECTS: Readonly<Record<string, EffectArt>> = {
  chafariz: EFFECT.fountainNight,
}
/** Lamps this strong count as lit for what is only on or off: at dusk, at night and in a storm by day (STORM_LIGHT.lamps). */
export const LAMPS_LIT_FROM = 0.3
/** Night effects draw this far over the light map (LIGHT_MAP_DEPTH), so the night never dims them. */
export const NIGHT_EFFECT_OVER_MAP = 1
