/** The chicken coop's numbers (#204, owner approved 2026-12-15). Rules live in `coop/`. */

/** Hens a coop of each size holds (size 0 = not built). */
export const COOP_SIZES = [4, 8, 12] as const
export type CoopSize = 0 | (typeof COOP_SIZES)[number]

/** Portions a hen eats at each night meal. */
export const PORTIONS_PER_HEN_PER_DAY = 1
/** Feed ground from one unit of each raw item. */
export const RACAO_PER_MILHO = 4
export const RACAO_PER_CAPIM = 1
/** Eggs one nest holds. */
export const EGGS_PER_NEST = 1

/** Shop prices (réis): a hen, and ready feed from Tia Lurdinha. */
export const HEN_PRICE = 3000
export const RACAO_PRICE = 150

/** Portions the silo holds (20 days for 12 hens). */
export const SILO_CAPACITY = 240

/** Days in a row a hen was fed that reach each egg tier (Comum, Bom, Ótimo, Perfeito); a lower tier holds between steps. */
export const EGG_STREAK_STEPS = [1, 2, 4, 7] as const
/** Base price of an egg (réis, tier Comum); the quality multipliers give Bom 750, Ótimo 1,050, Perfeito 1,500. */
export const EGG_BASE_PRICE = 600

/** Night meals a long absence settles at most (a hen's streak and the silo cannot change after this many). */
export const MAX_CATCHUP_NIGHTS = 60
