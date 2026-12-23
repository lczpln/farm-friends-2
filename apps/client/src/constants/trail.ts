import { atDensity, type Biome, type InteriorId, INTERIOR_MAP } from '@ff2/shared'
import type { WeatherKind } from './weather'
import { BIOME_SIGN_SOUND, SOUND } from './audio'

/** The trail's name on the card shown when it opens (#337). */
export const TRAIL_NAME = 'Trilha'

/** Re-entering a gate's reach cannot trigger repeated trail reads while a farmer paces beside it. */
export const GATE_CHECK_GAP_MS = 10_000
export const GATE_CLOSED = {
  /** Multiplied by the warm paper texture to give a neutral grey. */
  paper: 0xa5c5f2,
  tail: 0xa2a2a2,
  tag: (owner: string) => `${owner} saiu`,
  notice: (owner: string) => `A porteira de ${owner} está fechada.`,
} as const

/**
 * The farm name over each neighbour's gate on the trail, a living paper tag (Lucas 2026-12-18, "papel vivo"): it springs
 * up as the farmer comes near and folds away as they leave; a friend's wears a heart (and a green dot while they play),
 * a suggested neighbour's is paler with a "+" (only a friend request there). Only the player's own gate has the
 * FAZENDA sign, so the tags never name it.
 */
export const GATE_TAG = {
  /** Paper around the letters, as a villager's tag (`NPC_TAG`). */
  padX: 4,
  padY: 3,
  /** The farm's name, a fibre rule, then the owner's name: the space around the rule and its height. */
  lineGap: atDensity(1),
  ruleHeight: atDensity(1),
  /** The tag's tail tip stands this far over the top of its gate's mailbox (critic r1: close, tied to the gate). */
  overMailboxPx: atDensity(7),
  /** Without a mailbox (never on a built trail), the tag's foot this far over the gate's middle on the ground. */
  liftPx: atDensity(42),
  /** The paper's tail pointing down at the mailbox: half its width and its height. */
  tailHalf: atDensity(3),
  tailHeight: atDensity(3),
  /** A dark ring round the paper, as the rest of the paper family wears over dark crowns (critic r1). */
  rimPx: atDensity(1),
  /** The tag always stays whole on screen: this far inside the screen's edge (screen px, critic r1: never cut). */
  screenMarginPx: 8,
  /** Two tags never overlap: the later one stacks this far above the one it would touch. */
  stackGapPx: atDensity(3),
  /** Longer farm names are cut at a word to this many letters (names go up to 24), so a tag never spans the lane. */
  maxChars: 16,
  /** Springs up within this many tiles of the farmer, folds away beyond `hideTiles`. */
  showTiles: 6,
  hideTiles: 9,
  /** Springing up: from this scale with an overshoot; folding away: down to `foldScale` as it fades. */
  springMs: 280,
  springFrom: 0.5,
  springEase: 'Back.easeOut',
  foldMs: 160,
  foldScale: 0.7,
  /** While shown it bobs this far up and back, once per `bobMs` (whole pixels). */
  bobPx: atDensity(1),
  bobMs: 2400,
  /** The tag of the gate nearest the farmer stands this much higher than the others. */
  nearestLift: atDensity(2),
  /**
   * A suggested neighbour's paper is paler: a white wash this strong over it (see-through paper would show the dark
   * rim); its letters keep the full ink (critic r1: contrast on grass).
   */
  suggestedWash: 0.4,
  /**
   * A friend's heart (atelier icon), or a suggested neighbour's "+", on the tag's left end: its middle this far out of
   * it, so it never hides a letter.
   */
  heartIcon: 'coracao',
  heartOut: atDensity(5),
  /** ...and this far above the tag's middle, clear of the frame's corner and the fence posts behind (critic r2). */
  heartLift: atDensity(1),
  /**
   * The green dot of a friend playing now, on the tag's top right corner: dark outline, a cream ring, the green core
   * (critic r1: reads over green crowns). Only a ring around it pulses, never the dot's colour.
   */
  onlineRadius: atDensity(4),
  onlineColour: 0x6cc85a,
  onlinePulseTo: 1.9,
  onlinePulseMs: 1400,
  /** The "+" of a suggested neighbour: a paper disc with a cross where a friend's heart is (the tag's left end). */
  plusRadius: atDensity(6),
  plusArm: atDensity(3),
  plusStroke: atDensity(1),
} as const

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

/** The interface sounds the trail uses (no soundscape of its own yet). */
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
] as const
