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
