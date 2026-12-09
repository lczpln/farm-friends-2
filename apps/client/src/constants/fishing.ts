import { atDensity, ESCAPE, FARM_REFUSAL, type Escape } from '@ff2/shared'

/**
 * Fishing on the farm (M6, minigame C "Ritmo"). Sizes designed at density 1 (atDensity), times in ms. Everything
 * drawn here is PROVISIONAL, in code, until atelier draws the bobber, the line, the ring, a "pescar" cycle with the
 * rod in hand and a splash: the fight's look follows docs/design/prototypes/pesca.html.
 */

/** The farmer walks to this distance from the pond's centre to cast (inside the server's FISHING_REACH_TILES). */
export const FISHING_STAND_TILES = 1.7
/** Directions tried around the pond for a free place to stand, starting from the side the farmer comes from. */
export const FISHING_STAND_TRIES = 12

/** The bobber in the water: where it lands from the farmer toward the pond's centre, its size and its moves. */
export const BOBBER = {
  /** Share of the way from the farmer to the pond's centre. */
  landShare: 0.75,
  radius: atDensity(2),
  /** Floating: a slow bob of this height and period. */
  bobPx: atDensity(1),
  bobMs: 900,
  /** A bite pulls it under by this much, twitching every `twitchMs`. */
  dipPx: atDensity(3),
  twitchMs: 90,
  /** The line leaves the farmer from about the hand's height. */
  handLiftPx: atDensity(14),
  colours: { top: 0xd8402c, bottom: 0xf6ead0, line: 0xf6ead0, outline: 0x30140f },
  lineAlpha: 0.7,
} as const

/** The fight's screen widgets: the ring over the centre of the screen, the hook bar above it. */
export const FIGHT_VIEW = {
  /** Radius of the ring at size 1 (closes toward RING_TARGET x this). */
  ringRadius: atDensity(40),
  ringWidth: atDensity(2),
  targetWidth: atDensity(1),
  /** Ring centre: this far above the screen's middle (the farmer stays visible under it). */
  liftPx: atDensity(30),
  bar: { width: atDensity(110), height: atDensity(6), gap: atDensity(14), border: atDensity(1) },
  colours: {
    ring: 0xfff3dc,
    target: 0xfff3dc,
    feint: 0xe53b2c,
    barBack: 0x30140f,
    bar: 0xf0b429,
    barLow: 0xe53b2c,
  },
  targetAlpha: 0.5,
  /** A fading ring (vanish) shows at this opacity once past VANISH_FROM_RING. */
  vanishAlpha: 0,
  /** The bar turns red under this. */
  lowBar: 0.2,
  /** The word for a tap stays this long under the ring. */
  wordMs: 500,
  wordDrop: atDensity(48),
} as const

/** In-game text (pt-BR). */
export const FISHING_TEXT = {
  wait: 'Espera a boia afundar...',
  bite: 'Agora!',
  perfect: 'Perfeito!',
  good: 'Bom',
  miss: 'Errou',
  feint: 'Era finta!',
  perfectCatch: 'Captura perfeita!',
  caught: (name: string, cm: number) => `${name}, ${cm} cm`,
  firstCatch: 'Primeiro do álbum!',
  escaped: {
    [ESCAPE.early]: 'Puxou cedo! O peixe se assustou.',
    [ESCAPE.late]: 'Demorou! O peixe soltou a isca.',
    [ESCAPE.fought]: 'O peixe escapou.',
    [ESCAPE.gone]: 'O peixe foi embora.',
  } satisfies Record<Escape, string>,
  refused: {
    [FARM_REFUSAL.noWater]: 'Sua fazenda não tem água para pescar.',
    [FARM_REFUSAL.pescaTooLow]: 'Precisa de mais prática de pesca para este lugar.',
    [FARM_REFUSAL.noEnergy]: 'Sem energia para pescar.',
  } as Readonly<Record<string, string>>,
} as const

/** A reel the server found early (clock drift) is sent again after this long, this many times at most. */
export const REEL_RETRY_MS = 1000
export const REEL_RETRIES = 3
