import { atDensity, type Biome, type InteriorId, INTERIOR_MAP } from '@ff2/shared'
import type { WeatherKind } from './weather'
import { BIOME_SIGN_SOUND, SOUND } from './audio'

/** The trail's name on the card shown when it opens (#337). */
export const TRAIL_NAME = 'Trilha'

/** Re-entering a gate's reach cannot trigger repeated trail reads while a farmer paces beside it. */
export const GATE_CHECK_GAP_MS = 10_000
export const GATE_CLOSED = {
  /** Multiplied by the warm wood to give a neutral grey. */
  wood: 0x9fb4d0,
  icon: 'cadeado',
  notice: (owner: string) => `A porteira de ${owner} está fechada.`,
} as const

/**
 * The wooden plaque over each neighbour's gate on the trail (#639, Lucas 2026-12-22, option 2): the farm's name on dark
 * planks, the owner's on a light plate clipped under them, a medallion on the left end (a friend's own head, with a green
 * dot while they play; a "+" for any other neighbour, only a friend request there; a padlock once closed) and a sprig
 * of the farm's biome behind the top right corner. It springs up as the farmer comes near and folds away as they leave.
 * Only the player's own gate has the FAZENDA sign, so the plaques never name it.
 */
export const GATE_TAG = {
  /** Wood left and right of the letters, from the medallion's rim and to the plank's end. */
  padX: atDensity(4),
  /** The farm's capitals stand this far under the plank's middle: a tilde clears its top line, the feet the clips. */
  farmNameDropPx: 1,
  /** The frame each cut end of the plank and the plate keeps (`CutPaper`). */
  plankCorner: atDensity(6),
  plateCorner: atDensity(4),
  platePadX: atDensity(8),
  /** The plate laps over the plank's foot by this much, held by two metal clips this far in from its ends. */
  plateLap: atDensity(2),
  clip: { inset: atDensity(4), width: atDensity(2), height: atDensity(5), light: 0xc9ccd2, dark: 0x6d7078 },
  /** The disc a head, "+" or padlock sits on, inside the medallion's wooden ring. */
  medallionRing: atDensity(3),
  medallionDisc: { key: 'porteira-medalhao-fundo', line: atDensity(1), colours: { ring: 0x30140f, fill: 0xe8d6ae } },
  /** A friend's head fills the disc inside its line. */
  headKeyPrefix: 'porteira-cabeca:',
  headRadius: atDensity(8),
  /** Until a head is painted, or when it cannot be: nobody's face, never the player's. */
  fallbackIcon: 'amigos',
  /** The sprig stands behind the plank: its middle this far in from the right end and over the plank's top. */
  sprig: { in: atDensity(10), up: atDensity(4) },
  /** The plaque's tail tip stands this far over the top of its gate's mailbox (critic r1: close, tied to the gate). */
  overMailboxPx: atDensity(7),
  /** Without a mailbox (never on a built trail), the plaque's foot this far over the gate's middle on the ground. */
  liftPx: atDensity(42),
  /** The plate's tail pointing down at the mailbox: half its width and its height. */
  tailHalf: atDensity(3),
  tailHeight: atDensity(3),
  tailColour: 0xf79a60,
  rimPx: atDensity(1),
  /** The plaque always stays whole on screen: this far inside the screen's edge (screen px, critic r1: never cut). */
  screenMarginPx: 8,
  /** A shown plaque pushed up under the HUD by no more than this stays (screen px). */
  hudSlackPx: atDensity(3),
  /** Two plaques never overlap: the later one stacks this far above the one it would touch. */
  stackGapPx: atDensity(3),
  /** Longer names are cut at a word to this many letters (names go up to 24), so a plaque never spans the lane. */
  maxChars: 16,
  /**
   * Springs up within this many tiles of the farmer in view, folds away beyond `hideTiles` (#520: read before arriving; the gap
   * between the two keeps it from flickering when the farmer turns at the edge). Gates stand 6 tiles apart.
   */
  showTiles: 7,
  hideTiles: 8.5,
  /**
   * It also springs up wherever the farmer is once the camera looks at its gate (Lucas 2026-12-23): the mailbox at least
   * `showInsetPx` screen px inside the view, until it is nearer the edge than `hideInsetPx`. Wide enough that a phone
   * dragged along the lane shows two plaques, not three.
   */
  sight: { showInsetPx: atDensity(24), hideInsetPx: atDensity(8) },
  /** A friend's head is painted from this far from what the camera looks at, so it is there when the plaque springs up. */
  portraitTiles: 12,
  /**
   * Zoomed out the plaques keep their size on the screen, as the home pin does (critic r1: shrunk letters lose their
   * strokes); below this zoom the gates are too close together for two, so only the nearest one's shows.
   */
  oneAtATimeBelowZoom: 0.85,
  /** Another gate must be this much closer (tiles) to take over as the nearest: no swapping back and forth between two. */
  nearestStickTiles: 0.5,
  /** Springing up: from this scale with an overshoot; folding away: down to `foldScale` as it fades. */
  springMs: 280,
  springFrom: 0.5,
  springEase: 'Back.easeOut',
  foldMs: 160,
  foldScale: 0.7,
  /** While shown it bobs this far up and back, once per `bobMs` (whole pixels). */
  bobPx: atDensity(1),
  bobMs: 2400,
  /** The plaque of the gate nearest the middle of the view stands this much higher than the others. */
  nearestLift: atDensity(2),
  /**
   * The green dot of a friend playing now, on the medallion's lower left rim: dark outline, a cream ring, the green core
   * (critic r1: reads over green crowns). Only a ring around it pulses, never the dot's colour.
   */
  onlineRadius: atDensity(4),
  onlineOffset: atDensity(8),
  onlineColour: 0x6cc85a,
  onlinePulseTo: 1.9,
  onlinePulseMs: 1400,
  /** The "?" of a neighbour the player does not know yet (Lucas 2026-12-25), 'x' for each square of `cell` px. */
  unknown: {
    cell: atDensity(1),
    colours: { x: 0x30140f },
    rows: [
      '.xxxxx.',
      'xxxxxxx',
      'xx...xx',
      '....xxx',
      '...xxx.',
      '..xxx..',
      '..xx...',
      '.......',
      '..xx...',
      '..xx...',
    ],
  },
  /** The letter of a request without an answer: the icon `carta` made narrower, so paper shows between it and the ring. */
  waiting: {
    cell: 1,
    colours: { o: 0x30140f, p: 0xf6ecd2, f: 0xb09a72, s: 0xc23a2b, l: 0xf08a6a },
    rows: [
      'oooooooooooooooooooooooooooo',
      'oppppppppppppppppppppppppppo',
      'offppppppppppppppppppppppffo',
      'oppfppppppppppppppppppppfppo',
      'opppfppppppppppppppppppfpppo',
      'oppppffppppppppppppppffppppo',
      'oppppppfppppppppppppfppppppo',
      'opppppppffppppppppffpppppppo',
      'opppppppppfpplsppfpppppppppo',
      'oppppppppppfllssfppppppppppo',
      'oppppppppppssssssppppppppppo',
      'oppppppppffssssssffppppppppo',
      'opppppppfpppsssspppfpppppppo',
      'opppppffpppppsspppppffpppppo',
      'oppppfppppppppppppppppfppppo',
      'oppffppppppppppppppppppffppo',
      'offppppppppppppppppppppppffo',
      'oppppppppppppppppppppppppppo',
      'oooooooooooooooooooooooooooo',
    ],
  },
} as const

/**
 * A tap on a plaque opens its gate's bubbles (Lucas 2026-12-25). With the gate's middle nearer the view's edge than this
 * (screen px), or no room for the bubbles over it, the view glides to the gate first, so what lights up is seen.
 */
export const GATE_TAP_SIDE_ROOM_PX = atDensity(24)

/** The sprig on a plaque's corner, by the biome of the farm behind the gate: the biome sign's own ornaments. */
export const GATE_SPRIG_ICONS: Readonly<Record<Biome, string>> = {
  serra: 'placa-serra-pinheiro',
  campo: 'placa-campo-flores',
  rio: 'placa-rio',
  mata: 'placa-mata',
}

/** The way home on the trail: the edge pin with a house pointing at the player's own gate (Lucas 2026-12-18). */
export const HOME_PIN = {
  icon: 'casa',
  /**
   * The gate, its posts and its FAZENDA sign (1.6 tiles down-left of the gate, about 50 art px to its left) around the
   * gate's middle on the ground (world px): the pin shows once none of it does.
   */
  halfWidth: atDensity(56),
  height: atDensity(40),
} as const

/**
 * A pin at the end of a road that leaves the map: the road's mouth around the middle of its door (world px). The pin
 * shows once none of it is on the screen.
 */
export const ROAD_END_PIN = {
  halfWidth: atDensity(24),
  height: atDensity(12),
} as const

/**
 * The way to Vila do Sino on the trail (Lucas 2026-12-25): the edge pin with its bell tower, pointing at the end of the
 * village's road, where one goes through (Lucas 2026-12-26: not at the wooden sign beside it).
 */
export const VILLAGE_PIN = {
  icon: 'vila',
  ...ROAD_END_PIN,
} as const

/**
 * A new farm's gate raised on the open trail (Lucas 2026-12-23: live, in the lot kept for it, so it never reads as a
 * bug): the closed fence shakes under three hammer blows, its boards pop off, the dirt path runs up from the lane, the
 * two gate leaves spring up with a hop, each raising dust only as it lands (critic: the gate is the star, never behind a
 * cloud), then the mailbox; the finished gate is left in sight for a moment before its name plaque. Times from the first
 * blow; scales grow from each piece's foot.
 */
export const GATE_RAISING = {
  /** The last blow is the strongest: it shakes this many times more. Small dust, low at the boards' feet. */
  knocks: { count: 3, everyMs: 230, shakePx: atDensity(1), lastBlow: 2, dustScale: 0.6, dustInFrontTiles: 0.35 },
  /** The boards in the way: up and gone, one after another. */
  fenceOff: { atMs: 760, everyMs: 70, ms: 240, risePx: atDensity(9), ease: 'Quad.In' },
  /** The path, from the lane to the gate, a row at a time. */
  path: { atMs: 860, everyMs: 110 },
  gate: {
    atMs: 1240,
    everyMs: 170,
    ms: 420,
    hopPx: atDensity(9),
    dustScale: 1,
    /** Before the gate: the sound creaks for 0.55 s, and its latch must fall as the second leaf lands (critic r2). */
    soundAtMs: 1175,
  },
  mailbox: { atMs: 1780, ms: 340, hopPx: atDensity(5) },
  /** The finished chord and a sparkle on the gate, and the plaque only once both were seen. */
  doneAtMs: 2120,
  plaqueAtMs: 2560,
  sparkleScale: 1.4,
  /** The share of a piece's time it takes to stretch up and leave the ground; the rest it falls and settles. */
  stretch: { from: 0.2, over: 1.12, squash: 0.92, topAt: 0.45, landAt: 0.75 },
} as const

/** Door bubbles over a trail gate open this much higher than over a piece, clear of the fence (critic r1). */
export const TRAIL_GATE_BUBBLE_LIFT_PX = atDensity(16)

/**
 * The hanging biome sign (#337, Lucas 2026-12-17, option 1): a plank on two cords from the top of the screen that
 * drops when the farmer enters a biome's stretch, swings, holds and rises away. Times and swing follow the approved
 * reference (about 2.9 s; still by 60 %, rising from 86 %).
 */
export const BIOME_SIGN = {
  /** It starts this long after the farmer crosses into the stretch. */
  delayMs: 450,
  totalMs: 2900,
  /**
   * Keyframes of the motion: [share of the time, height (0 = hanging in place, -1 = above the screen), swing sideways
   * in art px at density 1]. It swings by sliding, never turning: a turned plank breaks its pixels and the text blurs
   * (critic r1).
   */
  keys: [
    [0, -1, 0],
    [0.14, 0.06, 0],
    [0.2, -0.02, -3],
    [0.28, 0.01, 2],
    [0.36, 0, -1],
    [0.44, 0, 1],
    [0.6, 0, 0],
    [0.86, 0, 0],
    [1, -1, 0],
  ] as readonly (readonly [number, number, number])[],
  /** With reduced motion it only fades: in by `fadeIn`, out from `fadeOut` (shares of the time). */
  fadeIn: 0.14,
  fadeOut: 0.86,
  /** It starts rising (and its rise sound plays) at this share of the time: the keys' last hold ends here. */
  risesAt: 0.86,
  /** Going up at once when the next biome's sign drops. */
  hurryMs: 200,
  /** The plank hangs this far under the HUD's bottom; the cords run up to the screen's top. */
  gapUnderHud: atDensity(24),
  cordWidth: atDensity(1),
  /** Each cord this far in from the plank's side. */
  cordInset: atDensity(18),
  /** The name's middle and the weather line's, from the plank's top. */
  nameY: atDensity(14),
  weatherY: atDensity(27),
  /** Between the sky's icon and its words. */
  weatherIconGap: atDensity(1),
  /** Text and ornaments keep this much space around the plank's ends. */
  nameInset: atDensity(11),
  /** Two lines of a long name sit this much closer than the font's own, so they fit the plank unscaled. */
  nameLineSpacing: -11,
  screenInset: atDensity(9),
  /** The shadow under the plank. */
  shadowDrop: atDensity(3),
  shadowAlpha: 0.35,
} as const

/** One corner ornament of the biome sign: an atelier icon (drawn for the left corner) and its middle from the corner. */
export interface SignOrnament {
  icon: string
  /** In from the plank's side and up from its top (its foot stands on the plank's top edge). */
  in: number
  up: number
  /** Independent sizes keep loose stones from looking like two mirrored piles. */
  scale?: readonly [left: number, right: number]
}

/**
 * The corner ornaments of each biome's sign, back to front, for the left corner (the right one is its mirror). Icons
 * are 32 px cells, so a corner wears two to stand out over the trail behind it (critic r1): a tall one at the corner
 * rising well over the plank, a lower one beside it.
 */
export const BIOME_SIGN_ORNAMENTS: Readonly<Record<Biome, readonly SignOrnament[]>> = {
  serra: [
    { icon: 'placa-serra', in: atDensity(19), up: atDensity(5) },
    { icon: 'placa-serra-pinheiro', in: atDensity(6), up: atDensity(6) },
  ],
  campo: [
    { icon: 'placa-campo', in: atDensity(19), up: atDensity(5) },
    { icon: 'placa-campo-flores', in: atDensity(6), up: atDensity(6) },
  ],
  rio: [{ icon: 'placa-rio', in: atDensity(4), up: atDensity(2) }],
  mata: [{ icon: 'placa-mata', in: atDensity(4), up: atDensity(2) }],
}

export const INTERIOR_NAMES = {
  [INTERIOR_MAP.house]: 'Casa',
  [INTERIOR_MAP.coop]: 'Galinheiro',
  [INTERIOR_MAP.barn]: 'Celeiro',
  [INTERIOR_MAP.estufa]: 'Estufa',
} as const satisfies Record<InteriorId, string>

export type PlaceStyle = Biome | InteriorId | 'trail' | 'morro' | 'river' | 'mine' | 'village'
const corner = (icon: string): SignOrnament => ({ icon, in: atDensity(5), up: atDensity(4) })

export const PLACE_ORNAMENTS: Record<PlaceStyle, readonly SignOrnament[]> = {
  ...BIOME_SIGN_ORNAMENTS,
  trail: [corner('placa-com-nome')],
  morro: [corner('placa-serra-pinheiro')],
  river: [corner('placa-rio')],
  mine: [
    { icon: 'pedra', in: atDensity(6), up: 0, scale: [1, 0.875] },
    { icon: 'pedra', in: atDensity(15), up: atDensity(-3), scale: [0.5, 0.625] },
    { icon: 'pedra', in: atDensity(21), up: atDensity(-4), scale: [0.25, 0.1875] },
  ],
  village: [corner('sino')],
  [INTERIOR_MAP.house]: [corner('casa')],
  [INTERIOR_MAP.coop]: [corner('desbloqueio-galinheiro')],
  [INTERIOR_MAP.barn]: [corner('desbloqueio-celeiro')],
  [INTERIOR_MAP.estufa]: [corner('desbloqueio-estufa')],
}

/** The sky's icon on the sign, by day and by night (atelier icons, the same as the weather's). */
export const WEATHER_ICONS: Readonly<Record<WeatherKind, { day: string; night: string }>> = {
  limpo: { day: 'sol', night: 'lua' },
  'poucas-nuvens': { day: 'sol-nuvem', night: 'poucas-nuvens-noite' },
  nublado: { day: 'nublado-dia', night: 'nublado-noite' },
  chuva: { day: 'chuva-dia', night: 'chuva-noite' },
  tempestade: { day: 'tempestade-dia', night: 'tempestade-noite' },
  neblina: { day: 'neblina-dia', night: 'neblina-noite' },
  geada: { day: 'geada-dia', night: 'geada-noite' },
}

/** The weather in words on the sign's second line ("Chuvisco · 21°"). */
export const WEATHER_WORDS: Readonly<Record<WeatherKind, string>> = {
  limpo: 'Céu limpo',
  'poucas-nuvens': 'Poucas nuvens',
  nublado: 'Nublado',
  chuva: 'Chuva',
  tempestade: 'Tempestade',
  neblina: 'Neblina',
  geada: 'Geada',
}

/**
 * The weather along the trail (Lucas 2026-12-24): each biome's stretch has its own sky, and between two of them it
 * changes little by little with the way walked, over `crossingTiles` (half on each side of the border, never past the
 * middle of a short stretch). The clouds come first: rain and storms wait for `rainAfter` of the way to the wetter side.
 */
export const TRAIL_SKY = {
  crossingTiles: 20,
  rainAfter: 0.3,
  /**
   * A darker sky's shade comes ahead of its rain, so no drop falls on ground in full sun: it begins `ahead` tiles
   * before the border and is whole `within` tiles past it, falling evenly with the way (critic 2026-12-24).
   */
  shade: { ahead: 16, within: 8 },
  /** A storm goes this far into its own light (STORM_LIGHT): the trail's forest is dark already (critic: 10 % lighter). */
  stormLight: 0.7,
  /** The light, the wind and the clock's sky move in this many steps over a crossing. */
  steps: 32,
  /** The light goes with the walk, no slower than this from clear to storm (ms): a short stretch is crossed in 6 s. */
  lightEaseMs: 3000,
  /** A storm is heard this many tiles from where it is overhead: the nearer, the sooner and louder its thunder. */
  thunderTiles: 36,
  /** Puddles and rime lie in patches this long, each under its own sky. */
  patchTiles: 8,
  puddlesPerPatch: 2,
} as const

/** The interface sounds the trail uses (no soundscape of its own but the weather's). */
export const TRAIL_UI_SOUNDS = [
  SOUND.bubbles,
  SOUND.tap,
  SOUND.denied,
  SOUND.open,
  SOUND.close,
  SOUND.mapReady,
  SOUND.confirm,
  SOUND.itemIn,
  BIOME_SIGN_SOUND.drops,
  BIOME_SIGN_SOUND.rises,
  SOUND.notification,
  SOUND.fenceKnock,
  SOUND.stepEarth,
  SOUND.gate,
  SOUND.buildDone,
  SOUND.coin,
  SOUND.sell,
  SOUND.letter,
  SOUND.pieceLand,
] as const
