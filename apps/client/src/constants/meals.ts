import { atDensity, type DishId } from '@ff2/shared'
import { HAND_POINT } from './character'
import { PAN_STEAM, type PuffLook } from './ambient'
import { SOUND } from './audio'

/** The point of the farmer's sheet the dish is held by (the hand that throws the seeds). */
export const MEAL_HAND = HAND_POINT

/**
 * Eating a dish (Lucas 2026-12-29): the farmer tosses it up, catches it, takes one bite and it is gone. The times are
 * the frames of the cycle `comer` (art/characters, checked by `work/workTiming.test.ts`), in ms from its start.
 */
export const MEAL_SHOW = {
  tossFrame: 2,
  tossMs: 270,
  catchFrame: 4,
  catchMs: 690,
  biteFrame: 5,
  biteMs: 810,
  ms: 1_520,
  /** The pause on the bite, as on a blow that lands: all of it comes on top of the cycle's own time. */
  biteHoldMs: 120,
  /** How high the dish flies over the hands (world px). */
  risePx: atDensity(23),
  /** The hands hold it by its middle: its foot is this far under them (world px), and level with them as it leaves. */
  belowHandsPx: 5,
  /** At the bite: the mouth is this far over the hands (world px). */
  mouthOverHandsPx: 6,
  /** What is bitten comes up over the mouth; out of a bowl one sees the food go in, so it stays under it (world px). */
  biteOverMouthPx: 3,
  servedUnderMouthPx: 2,
  /** The dish at half its icon's size, as tall as a bowl is beside the farmer. */
  shrink: 2,
  keyPrefix: 'refeicao:',
  /** What is eaten from the hand shows the bite this long, then the rest is gone. */
  bittenMs: 260,
  /** Bowls, plates and jars are never bitten: whole while their food goes up, then gone at once in a puff of steam. */
  emptyMs: 250,
} as const

export const MEAL_TEXT = {
  doesNotFit: 'Barriga cheia!',
  /** Under it, beside the clock: how long until the dish fits. */
  fitsIn: (wait: string) => `Cabe em ${wait}`,
  /** Beside how much of the belly a dish fills, in the Bolsa's receipt. */
  fills: 'SACIEDADE',
  satiety: (percent: number) => `Saciedade: ${percent}%`,
  empties: (wait: string) => `Zera em ${wait}`,
} as const

/** What a meal is heard by, one's own and others': every map loads them. */
export const MEAL_SOUNDS = [
  SOUND.toolTaken,
  SOUND.bite,
  SOUND.mouthful,
  SOUND.xpIn,
  SOUND.itemIn,
  SOUND.denied,
] as const

/** Small puffs of the pan's steam a bowl, a plate or a jar goes in, each once. */
export const MEAL_PUFF = {
  ...PAN_STEAM,
  texture: 'refeicao-vapor',
  frame: { width: 16, height: 20 },
  frames: 6,
  frameMs: 40,
  puffs: 1,
  mouth: { x: 8, y: 14 },
  rise: 6,
  radius: 2.6,
  growth: 1.2,
  drift: 0,
  winding: 0,
  alphas: [0.9, 0.8, 0.6, 0.4, 0.2],
} as const satisfies PuffLook

/** Where each of them starts from the middle of the dish, and how far it goes (world px): one to each side, as one over the shirt reads as a stain. */
export const MEAL_PUFFS_AT = [
  { x: -5, y: 1, outPx: -6 },
  { x: 5, y: 1, outPx: 6 },
] as const

/** The food that flies as it is bitten: up into the mouth out of a bowl, down as crumbs from what the hand holds. */
export const MEAL_SPECKS = {
  count: 9,
  sizePx: [1, 2],
  /** Into the mouth, one after another, each with a small hop (world px). */
  toMouth: { hopPx: [2, 5], ms: [120, 170], everyMs: 9 },
  /** Crumbs: thrown to the sides and fallen (world px). */
  crumbs: { outPx: [3, 10], upPx: [2, 6], fallPx: [10, 18], ms: [260, 420] },
} as const

/** "+15" with the energy's lightning over the farmer's head, then into the bar. */
export const MEAL_ENERGY = { aboveHeadPx: atDensity(8), holdMs: 420, flyMs: 430, semitones: 5 } as const

/** How a dish is eaten: bitten in the hand, or its food taken out of what it is served in. */
export const WARE = { hand: 'hand', served: 'served', jar: 'jar' } as const
export type Ware = (typeof WARE)[keyof typeof WARE]

const EATEN_FROM_HAND: ReadonlySet<DishId> = new Set([
  'amendoim-torrado',
  'milho-assado',
  'broa-de-milho',
  'pao-caseiro',
  'tilapia-assada',
  'batata-assada',
  'tomate-seco',
  'file-de-truta',
  'postas-de-dourado',
  'batata-doce-assada',
  'pao-de-alho',
  'cuca-de-uva',
  'torta-de-morango',
  'pizza-de-rucula',
  'bolo-de-mandioca',
  'pao-de-graos',
  'biscoito-de-gengibre',
  'pao-de-cara',
  'pamonha',
  'acaraje',
] satisfies DishId[])
const IN_JAR: ReadonlySet<DishId> = new Set(['doce-de-abobora', 'geleia-de-jabuticaba'] satisfies DishId[])

/** What stands beside these in their icon sticks to them at half the size: in the hand they have a drawing of their own. */
const DRAWN_ALONE: ReadonlySet<DishId> = new Set([
  'doce-de-abobora',
  'geleia-de-jabuticaba',
  'caldo-de-mandioca',
  'cara-do-ar-gratinado',
  'pao-de-alho',
] satisfies DishId[])
/** The icon a dish is held by. */
export const inHandIcon = (dish: DishId): string => (DRAWN_ALONE.has(dish) ? `${dish}-na-mao` : dish)

export const wareOf = (dish: DishId): Ware =>
  EATEN_FROM_HAND.has(dish) ? WARE.hand : IN_JAR.has(dish) ? WARE.jar : WARE.served

/** What the bite sounds like, to whoever eats and to who is near. */
export const biteSoundOf = (dish: DishId): string => (wareOf(dish) === WARE.hand ? SOUND.bite : SOUND.mouthful)
