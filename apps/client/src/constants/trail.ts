import { atDensity, type Biome } from '@ff2/shared'
import type { WeatherKind } from './weather'
import { SOUND } from './audio'

/** The trail's name on the card shown when it opens (#337). */
export const TRAIL_NAME = 'Trilha'

/** The farm name over each neighbour's gate on the trail (a villager's paper tag, `PaperTag`). */
export const GATE_TAG = {
  /** Paper around the letters, as a villager's tag (`NPC_TAG`). */
  padX: 4,
  padY: 3,
  /** The tag's foot this far above the gate's middle on the ground (world px): clear over the gate's posts and the
   * FAZENDA sign beside it (critic r1). */
  liftPx: atDensity(42),
  /** Longer farm names are cut at a word to this many letters (names go up to 24), so a tag never spans the lane. */
  maxChars: 16,
  /** Fully shown within this many tiles of the farmer, gone beyond `hideTiles`. */
  showTiles: 6,
  hideTiles: 9,
  /** Alpha change per frame while fading. */
  fadeStep: 0.08,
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
  /** Keyframes of the motion: [share of the time, height (0 = hanging in place, -1 = above the screen), angle °]. */
  keys: [
    [0, -1, 0],
    [0.14, 0.06, 0],
    [0.2, -0.02, -5],
    [0.28, 0.01, 3.5],
    [0.36, 0, -2],
    [0.44, 0, 1],
    [0.52, 0, -0.4],
    [0.6, 0, 0],
    [0.86, 0, 0],
    [1, -1, 0],
  ] as readonly (readonly [number, number, number])[],
  /** With reduced motion it only fades: in by `fadeIn`, out from `fadeOut` (shares of the time). */
  fadeIn: 0.14,
  fadeOut: 0.86,
  /** Going up at once when the next biome's sign drops. */
  hurryMs: 200,
  /** The plank hangs this far under the HUD's bottom; the cords run up to the screen's top. */
  gapUnderHud: atDensity(4),
  cordWidth: atDensity(1),
  /** Each cord this far in from the plank's side. */
  cordInset: atDensity(18),
  /** The corner ornaments' middles, from the plank's top corners (the left one; the right is its mirror). */
  ornamentIn: atDensity(4),
  ornamentUp: atDensity(2),
  /** The name's middle and the weather line's, from the plank's top. */
  nameY: atDensity(14),
  weatherY: atDensity(27),
  /** The shadow under the plank. */
  shadowDrop: atDensity(3),
  shadowAlpha: 0.35,
} as const

/** The corner ornament of each biome's sign (atelier icons, drawn for the left corner). */
export const BIOME_SIGN_ORNAMENT: Readonly<Record<Biome, string>> = {
  serra: 'placa-serra',
  campo: 'placa-campo',
  rio: 'placa-rio',
  mata: 'placa-mata',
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
  SOUND.notification,
] as const
