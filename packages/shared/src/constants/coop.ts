/**
 * The chicken coop's numbers (#204, owner approved 2026-12-15). Rules live in `coop/` and `animals/`; the streak
 * steps and the meal size every animal shares are in `animals.ts`.
 */

/** Hens a coop of each size holds (size 0 = not built). */
export const COOP_SIZES = [4, 8, 12] as const
export type CoopSize = 0 | (typeof COOP_SIZES)[number]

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

/** Base price of an egg (réis, tier Comum); the quality multipliers give Bom 750, Ótimo 1,050, Perfeito 1,500. */
export const EGG_BASE_PRICE = 600
