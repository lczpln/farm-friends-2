import { BAR_ITEM_ID } from '../items/bars'
import { MATERIAL_ID } from '../items/materials'
import { BUILD_ID } from './builds'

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

/** Shop prices (réis): a hen, and ready feed from Patricia. */
export const HEN_PRICE = 3000
export const RACAO_PRICE = 150

/** Portions the silo holds (20 days for 12 hens). */
export const SILO_CAPACITY = 240

/** Base price of an egg (réis, tier Comum); the quality multipliers give Bom 750, Ótimo 1,050, Perfeito 1,500. */
export const EGG_BASE_PRICE = 600
/** Base price of a mayonnaise (Lucas 2027-01-01, #955): the cheese's factor would pay less than an Ovo cozido. */
export const MAYONNAISE_BASE_PRICE = 1200

/** What Tio charges per order (#229). Working hours come from BUILD_HOURS, shared with the work clock. */
export const COOP_BUILDS = {
  [BUILD_ID.coop4]: {
    nivel: 22,
    reis: 60_000,
    from: 0,
    materials: { [MATERIAL_ID.lenha]: 60, [MATERIAL_ID.pedra]: 40 },
  },
  [BUILD_ID.coop8]: {
    nivel: 26,
    reis: 80_000,
    from: 4,
    materials: { [MATERIAL_ID.lenha]: 80, [MATERIAL_ID.pedra]: 60, [BAR_ITEM_ID.copper]: 5 },
  },
  [BUILD_ID.coop12]: {
    nivel: 31,
    reis: 120_000,
    from: 8,
    materials: { [MATERIAL_ID.lenha]: 100, [MATERIAL_ID.pedra]: 80, [BAR_ITEM_ID.silver]: 5 },
  },
  [BUILD_ID.silo]: {
    nivel: 26,
    reis: 50_000,
    from: null,
    materials: { [MATERIAL_ID.lenha]: 80, [MATERIAL_ID.pedra]: 40 },
  },
} as const
export const COOP_FRAME = {
  [BUILD_ID.coop4]: 'galinheiro_4',
  [BUILD_ID.coop8]: 'galinheiro_8',
  [BUILD_ID.coop12]: 'galinheiro_12',
  [BUILD_ID.silo]: 'silo',
} as const
export type CoopBuildId = keyof typeof COOP_BUILDS
