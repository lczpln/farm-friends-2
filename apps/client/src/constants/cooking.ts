import { atDensity, FARM_COMMAND, OVEN, STOVE } from '@ff2/shared'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'
import type { PieceLight } from './lighting'

interface Spot {
  x: number
  y: number
}

/** A place that cooks by itself, in its picture (art px from its foot). */
export interface FireLook {
  /** The piece's frame with no fire, then the fire's loop. */
  idle: string
  flames: readonly string[]
  /** Where the lenha goes in, and where the food does. */
  mouth: Spot
  food: Spot
  /** What the fire lights while it burns. */
  glow: readonly PieceLight[]
  /** How high over its foot the bar and the balloon stand; without it, over the whole picture. */
  signs?: { bar: number; balloon: number }
}

const flamesOf = (piece: string) => Array.from({ length: 8 }, (_, i) => `${piece}_chama${i + 1}`)

const OVEN_MOUTH = { x: atDensity(-10), y: atDensity(-9) }
const STOVE_MOUTH = { x: atDensity(-7), y: atDensity(-3.5) }

export const FIRE_LOOK = {
  oven: {
    idle: 'forno_consertado',
    flames: flamesOf('forno'),
    mouth: OVEN_MOUTH,
    food: OVEN_MOUTH,
    glow: [
      { kind: 'torch', ...OVEN_MOUTH },
      { kind: 'lampGround', x: OVEN_MOUTH.x, y: atDensity(1) },
    ],
  },
  stove: {
    idle: 'fogao',
    flames: flamesOf('fogao'),
    mouth: STOVE_MOUTH,
    food: { x: atDensity(-0.5), y: atDensity(-20) },
    // On the rug and the cook's feet, never over the whole wall (critic).
    glow: [
      { kind: 'torch', ...STOVE_MOUTH },
      { kind: 'lampGround', x: atDensity(-15), y: atDensity(7) },
    ],
    // By the pan, not over the tall chimney: the bar just under its mouth, clear of the smoke, and the dish over the lid.
    signs: { bar: atDensity(46), balloon: atDensity(25) },
  },
} as const satisfies Record<string, FireLook>

/** The stove's own places in its picture (art px from its foot). */
export const STOVE_LOOK = {
  /** Where the bubbles open over its foot. */
  bubblesAbove: atDensity(12),
  /** The pan's lid, where the steam leaves; it draws just over the stove, behind whoever stands before it. */
  lid: { x: atDensity(-0.5), y: atDensity(-22) },
  steamOver: 0.5,
} as const

export const COOKING_FIRE = {
  flameMs: 95,
  /** How far over the picture the bar stands, and the balloon, where the place has no spot of its own for them. */
  barAbove: atDensity(7),
  balloonAbove: atDensity(2),
  /** The balloon's drawn height over its tip, and what stays free between it and a bar that shows over it. */
  balloonSide: 30,
  barClear: 4,
  /** The crackle: its level beside the fire, and how far away it is no longer heard. */
  crackle: 0.28,
  heardTo: atDensity(140),
  /** The middle and the side of the small dish in the balloon, in its 32 px icon. */
  emblem: { x: 16, y: 12, side: 12 },
} as const

/** How many dishes are ready, by the balloon's top right corner and clear of the dish (from its tip). */
export const READY_COUNT = { x: 25, y: -26, side: 18 } as const

/** How the lenha and the ingredients fly in: the first one's wait after the lenha, and the time between two. */
interface Loading {
  afterMs: number
  everyMs: number
}

/** What each place says and makes, its commands and where its dish is kept in the player's doc. */
export const COOKING_PLACE = {
  oven: {
    icon: 'forno',
    title: 'Forno a lenha',
    verb: 'Assar',
    recipes: OVEN.recipes,
    fuel: OVEN.fuel,
    start: FARM_COMMAND.assar,
    take: FARM_COMMAND.retirarFornada,
    grow: FARM_COMMAND.aumentarFilaDoForno,
    loading: { afterMs: 110, everyMs: 70 },
  },
  stove: {
    icon: 'desbloqueio-cozinha',
    title: 'Fogão a lenha',
    verb: 'Cozinhar',
    recipes: STOVE.recipes,
    fuel: STOVE.fuel,
    start: FARM_COMMAND.cozinhar,
    take: FARM_COMMAND.tirarDoFogao,
    grow: FARM_COMMAND.aumentarFilaDoFogao,
    // One by one into the pan, as he stands over it.
    loading: { afterMs: 700, everyMs: 230 },
  },
} as const satisfies Record<string, { loading: Loading } & Record<string, unknown>>
export type CookingPlaceId = keyof typeof COOKING_PLACE
export type RecipeOf<Place extends CookingPlaceId> = (typeof COOKING_PLACE)[Place]['recipes'][number]

interface Gesture {
  cycle: CharacterCycle
  ms: number
}
const AT_THE_PAN: readonly Gesture[] = [
  { cycle: CHARACTER_CYCLE.plant, ms: 800 },
  { cycle: CHARACTER_CYCLE.knock, ms: 1200 },
]
/** Getting a dish going on the stove (2 to 3 s, #803): he bends to feed the fire, puts things in the pan, then stirs. */
export const COOKING_GESTURES: readonly Gesture[] = [{ cycle: CHARACTER_CYCLE.gather, ms: 650 }, ...AT_THE_PAN]
/** With no fire to feed he starts at the pan. */
export const NO_FIRE_GESTURES = AT_THE_PAN

/** The fire waits for the lenha to land, at most this long (ms). */
export const FIRE_WAIT_MS = 1200

export const COOKING_TEXT = {
  book: 'Receitas',
  emptyBook: 'Sem receitas',
  take: 'Retirar',
  takeReady: (dishes: number) => (dishes > 1 ? `Retirar ${dishes}` : 'Retirar'),
  changed: 'Confira os ingredientes',
  noFuel: 'Falta lenha',
  /** What one does to a dish that never meets the fire. */
  noFire: 'Preparar',
  missing: (ingredient: string) => `Falta ${ingredient.toLowerCase()}`,
  commonFish: 'Peixe comum',
} as const
