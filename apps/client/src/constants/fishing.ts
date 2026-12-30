import { atDensity, cmWords, ESCAPE, FARM_REFUSAL, type Escape } from '@ff2/shared'

/**
 * Fishing on the farm (M6, minigame C "Ritmo"). Sizes designed at density 1 (atDensity), times in ms.
 * The line and splash are drawn in code. The bite mark uses the HUD icon atlas.
 */

/**
 * The farmer walks to the bank at one of these distances from the tapped water (tiles), nearest first; the spot must
 * stand within the server's FISHING_REACH_TILES of the water.
 */
export const FISHING_STAND_RINGS_TILES = [1.3, 1.8, 2.3] as const
/** Directions tried around the tapped water for a free place to stand, starting from the side the farmer comes from. */
export const FISHING_STAND_TRIES = 12

/** Player-paced introduction before the first cast. */
export const FISHING_INTRO = [
  'Oi, {primo}! Sou a Ana, sobrinha do tio Cedinho.',
  'Quem vai te ensinar é a campeã de pesca da vila! Se duvidar, pergunta pra Pandora, minha gata. Ela tava lá!',
] as const

/** The strike reminder starts before the brief bite window. */
export const LESSON = {
  wait: 'Olho na boia!',
  strike: 'Afundou? Toca!',
  fight: 'Toca quando os aros se juntarem!',
} as const

/** The bobber in the water: where it lands past the water's edge, its size and its moves. */
export const BOBBER = {
  /** It lands this far past the water's nearest edge, along the cast (tiles). */
  intoWaterTiles: 0.6,
  radius: atDensity(2),
  /** Floating: a slow bob of this height and period. */
  bobPx: atDensity(1),
  bobMs: 900,
  /** A bite pulls it under by this much, twitching every `twitchMs`. */
  dipPx: atDensity(3),
  twitchMs: 90,
  strainMs: 180,
  strainPx: 2,
  /** The line leaves the farmer from about the hand's height. */
  handLiftPx: atDensity(14),
  colours: { top: 0xd8402c, bottom: 0xf6ead0, line: 0xf6ead0, outline: 0x30140f },
  lineAlpha: 0.7,
  /** A slack line from the rod's tip sags this far at its middle (critic #420); a bite pulls it taut. */
  lineSagPx: atDensity(8),
  /** The sagging line is drawn as this many straight pieces. */
  lineSegments: 12,
} as const

/**
 * The fight's widgets, grouped where the eye already is (critic, 2026-12-09): the ring centred on the bobber, the hook
 * bar right under it and the tap's word under the bar.
 */
export const FIGHT_VIEW = {
  /** Radius of the ring at size 1 (closes toward RING_TARGET x this). */
  ringRadius: atDensity(48),
  ringWidth: atDensity(2),
  targetWidth: atDensity(1),
  bar: { width: atDensity(64), height: atDensity(5), gap: atDensity(6), border: atDensity(1) },
  colours: {
    ring: 0xfff3dc,
    target: 0xfff3dc,
    feint: 0xe53b2c,
    barBack: 0x30140f,
    bar: 0xf0b429,
    barLow: 0xe53b2c,
  },
  /** A short burst at the target. Cream glints like the garden gate's mark a perfect tap. */
  burst: {
    ms: 260,
    pixel: atDensity(1),
    start: atDensity(19),
    goodTravel: atDensity(5),
    perfectTravel: atDensity(10),
    goodCount: 6,
    perfectCount: 12,
    outline: 0x244529,
    green: 0x84df51,
    highlight: 0xd5f98a,
    glint: 0xfff2b0,
    miss: 0xff7960,
  },
  targetAlpha: 0.5,
  /** A fading ring (vanish) shows at this opacity once past VANISH_FROM_RING. */
  vanishAlpha: 0,
  /** The bar turns red under this. */
  lowBar: 0.2,
  /** The word for a tap stays this long under the bar. */
  wordMs: 500,
  wordGap: atDensity(4),
} as const

/** The bite tells the eye, not the reader: the bobber dips, rings spread on the water, a "!" over the farmer. */
export const BITE_CUE = {
  /** Splash rings spreading from the bobber, one after another. */
  rings: 2,
  ringPeriodMs: 520,
  ringMaxPx: atDensity(9),
  ringAlpha: 0.8,
  /** Flattened like the water seen from the iso camera. */
  ringSquash: 0.5,
  /** The "!" stands this far above the farmer's foot (screen px at zoom 1). */
  markLiftPx: atDensity(44),
  mark: 'fisgada',
  /** Start fully opaque and oversized, then land above the hat without a delayed tween. */
  popMs: 150,
  popLiftPx: atDensity(4),
  popScale: 1.5,
  /** A short buzz on phones that can. */
  buzzMs: 60,
} as const

/** A landed fish pops up over the farmer with its name and size, then flies into the bag. */
export const CATCH_POP = {
  scale: 1.5,
  /** It rises from the bobber to just over the farmer's hat (world px above the foot), held up, its label above it. */
  liftPx: atDensity(39),
  labelLiftPx: atDensity(66),
  riseMs: 320,
  /** Shown with its label this long before flying to the bag. */
  holdMs: 1000,
  leapMs: 300,
  leapHeight: atDensity(24),
  leapWidth: atDensity(12),
  starLift: atDensity(17),
  captionGap: atDensity(12),
} as const

/** In-game text (pt-BR). */
export const FISHING_TEXT = {
  gotAway: (article: string, name: string) => `Era ${article} ${name.toLowerCase()}!`,
  perfect: 'Perfeito!',
  good: 'Bom',
  miss: 'Errou',
  feint: 'Era finta!',
  perfectCatch: 'Captura perfeita!',
  caught: (name: string, cm: number) => `${name}, ${cmWords(cm)}`,
  firstCatch: 'Primeiro do álbum!',
  /** What came with the fish. */
  prize: (name: string) => `${name}!`,
  gatePrize: 'Coloque na porteira',
  escaped: {
    [ESCAPE.early]: 'Puxou cedo! O peixe se assustou.',
    [ESCAPE.late]: 'Demorou! O peixe soltou a isca.',
    [ESCAPE.fought]: 'O peixe escapou.',
    [ESCAPE.gone]: 'O peixe foi embora.',
    [ESCAPE.bagFull]: 'Bolsa cheia! O peixe voltou pra água.',
  } satisfies Record<Escape, string>,
  refused: {
    [FARM_REFUSAL.noWater]: 'Sua fazenda não tem água para pescar.',
  } as Readonly<Record<string, string>>,
  /** A spot the player's Nível does not open yet (#404): the toast, and the line under the greyed Pescar bubble. */
  locked: (level: number) => `Abre no Nível ${level}.`,
  lockedCaption: (level: number) => `Nível ${level}`,
} as const

/** A reel the server found early (clock drift) is sent again after this long, this many times at most. */
export const REEL_RETRY_MS = 1000
export const REEL_RETRIES = 3

/**
 * The rod in the farmer's hand (#420): the line leaves its tip (the character sheets' point), and shows once the cast
 * throws it: the `cast` event of the `lancar` cycle (art/characters/*.json, checked by fishingTiming.test.ts).
 */
export const ROD = {
  tipPoint: 'vara.ponta',
  lineAfterMs: 360,
  /** How long the whole `lancar` cycle lasts. */
  castMs: 630,
} as const

/** The frame of the `puxar` cycle with the rod furthest back. */
const ROD_BACK_FRAME = 2

/**
 * Another player fishing (Lucas 2026-12-26), seen by whoever is on the same map: their cast, the line, the fight, and
 * the fish rising from the water to be held over their hat with its name and size.
 */
export const OTHERS_FISHING = {
  /** A cast older than this was thrown before this player looked: the line is simply out. */
  freshCastMs: 1500,
  /** Where the rod swings over an angler (world px from their foot): their name keeps off it. */
  rod: { halfWidth: atDensity(14), top: atDensity(38), bottom: atDensity(20) },
  /** The rod goes up this long after the cast is seen: the name over the angler has gone by then. */
  castLeadMs: 120,
  /** The splash's first frame is a small ring that reads as a square, not as water. */
  splashFromFrame: 2,
  /** The strike: the rod jerks back and stays there for a moment while water flies up all round the float. */
  strike: {
    frame: ROD_BACK_FRAME,
    ms: 220,
    splashes: [
      { x: 0, y: 0 },
      { x: -atDensity(6), y: atDensity(1) },
      { x: atDensity(6), y: atDensity(1) },
    ],
  },
  /** While it fights the fish runs from side to side with the float, splashing as it turns at each haul of the rod. */
  run: { px: atDensity(3), pullMs: 400 },
  /** A fish that gets away falls back in without rising to anyone's face. */
  leapHeight: atDensity(12),
  /** Between the papers of two catches side by side. */
  labelGap: atDensity(2),
  /** The catch shows this long, its rise included. */
  showMs: 2300,
  shrinkMs: 180,
  shrinkTo: 0.6,
} as const
