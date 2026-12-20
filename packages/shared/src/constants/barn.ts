import { BAR_ITEM_ID } from '../items/bars'
import { MATERIAL_ID } from '../items/materials'
import { BUILD_ID } from './builds'

/** The barn's numbers (#204, owner approved 2026-12-15). Rules live in `barn/` and `animals/`. */

/** Stalls a barn of each size has (size 0 = not built); any stall takes any kind. */
export const BARN_SIZES = [4, 8, 12] as const
export type BarnSize = 0 | (typeof BARN_SIZES)[number]

/** The kinds of barn animal. */
export const BARN_ANIMAL = {
  vaca: 'vaca',
  cabra: 'cabra',
} as const
export type BarnAnimalKind = (typeof BARN_ANIMAL)[keyof typeof BARN_ANIMAL]

/** Base price (réis, tier Comum) of a bucket of each kind's milk; the quality multipliers give the other tiers. */
export const MILK_BASE_PRICE: Readonly<Record<BarnAnimalKind, number>> = {
  vaca: 1000,
  cabra: 1600,
}

/** A cheese is worth this many times the milk it is made from. */
export const CHEESE_VALUE_FACTOR = 1.6

/** Buckets of milk one milking gives. */
export const MILK_PER_MILKING = 1

/** Patricia's prices (réis) and the Nível each animal opens at (#247). */
export const COW_PRICE = 8000
export const COW_NIVEL = 30
export const GOAT_PRICE = 15000
export const GOAT_NIVEL = 34

/** One price per order (#243); real working hours are defined once in BUILD_HOURS. */
export const BARN_BUILDS = {
  [BUILD_ID.barn4]: {
    nivel: 30,
    reis: 150_000,
    from: 0,
    materials: { [MATERIAL_ID.lenha]: 120, [MATERIAL_ID.pedra]: 80 },
  },
  [BUILD_ID.barn8]: {
    nivel: 34,
    reis: 200_000,
    from: 4,
    materials: { [MATERIAL_ID.lenha]: 150, [MATERIAL_ID.pedra]: 100, [BAR_ITEM_ID.silver]: 5 },
  },
  [BUILD_ID.barn12]: {
    nivel: 38,
    reis: 260_000,
    from: 8,
    materials: { [MATERIAL_ID.lenha]: 200, [MATERIAL_ID.pedra]: 120, [BAR_ITEM_ID.gold]: 5 },
  },
} as const
export const BARN_FRAME = {
  [BUILD_ID.barn4]: 'celeiro-animais_4',
  [BUILD_ID.barn8]: 'celeiro-animais_8',
  [BUILD_ID.barn12]: 'celeiro-animais_12',
} as const
export type BarnBuildId = keyof typeof BARN_BUILDS
export const isBarnBuildId = (value: unknown): value is BarnBuildId =>
  typeof value === 'string' && Object.hasOwn(BARN_BUILDS, value)
export const isBarnFrame = (frame: string) => Object.values<string>(BARN_FRAME).includes(frame)
