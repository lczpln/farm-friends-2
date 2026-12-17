/** Waterings the can holds by tier: ferro (start), bronze, prata, ouro (economy-balance.md, decided). */
export const WATERING_CAN_CHARGES: readonly number[] = [10, 20, 40, 80]

/** A tool tier Dona Cida's forge sells (#170): from this Nível, for these réis and these bars. */
export interface ForgeTier {
  level: number
  reis: number
  bars: { itemId: string; qty: number }
}

/** Bars each tier takes, whatever the tool (the home forge's table, docs/design/economy-balance.md, #170). */
const FORGE_BARS = {
  bronze: { itemId: 'barra-cobre', qty: 3 },
  prata: { itemId: 'barra-prata', qty: 6 },
  ouro: { itemId: 'barra-ouro', qty: 10 },
} as const

/** The tools the forge upgrades (the rod moved to Ana's fishing shop, #328; the foice has no tiers). */
export const FORGE_TOOLS = ['regador', 'enxada', 'picareta', 'machado'] as const
export type ForgeTool = (typeof FORGE_TOOLS)[number]

/**
 * Dona Cida's upgrades per tool, bronze, prata, ouro in order (prices decided 2026-12-12 and 2026-12-15, #170; levels
 * moved 2026-12-17, #407, so the forge keeps selling past Nível 28): the can's Nível 6 / 16 / 35 for 1,000 / 10,000 /
 * 80,000 réis, and so on; entry i takes the tool from tier i to tier i + 1. Every screen and rule reads the levels here.
 */
export const FORGE_UPGRADES: Readonly<Record<ForgeTool, readonly ForgeTier[]>> = {
  regador: [
    { level: 6, reis: 1_000, bars: FORGE_BARS.bronze },
    { level: 16, reis: 10_000, bars: FORGE_BARS.prata },
    { level: 35, reis: 80_000, bars: FORGE_BARS.ouro },
  ],
  enxada: [
    { level: 8, reis: 1_500, bars: FORGE_BARS.bronze },
    { level: 19, reis: 14_000, bars: FORGE_BARS.prata },
    { level: 37, reis: 90_000, bars: FORGE_BARS.ouro },
  ],
  picareta: [
    { level: 10, reis: 2_500, bars: FORGE_BARS.bronze },
    { level: 22, reis: 17_000, bars: FORGE_BARS.prata },
    { level: 41, reis: 100_000, bars: FORGE_BARS.ouro },
  ],
  machado: [
    { level: 11, reis: 3_000, bars: FORGE_BARS.bronze },
    { level: 25, reis: 20_000, bars: FORGE_BARS.prata },
    { level: 43, reis: 110_000, bars: FORGE_BARS.ouro },
  ],
}

/**
 * Work areas of the hoe and the can (#401, owner 2026-12-17): each tier opens the next shape, picked on the tool chip.
 * Entry i is the shape tier i unlocks (ferro: one plot, bronze: a line of 3, prata: a cross of 5, ouro: a 3x3).
 */
export const WORK_AREA_SHAPES = ['one', 'line', 'cross', 'square'] as const
export type WorkAreaShape = (typeof WORK_AREA_SHAPES)[number]

/** The tools that work an area. */
export const AREA_TOOLS = ['enxada', 'regador'] as const
export type AreaTool = (typeof AREA_TOOLS)[number]

/**
 * Energy one tap of each shape costs, in WORK_AREA_SHAPES order (#401, "Gostei, pode aprovar"): more per tap, less per
 * plot than one by one. Entry 0 is a single plot's cost (ENERGY_COST.till / water).
 */
export const WORK_AREA_ENERGY: Readonly<Record<AreaTool, readonly number[]>> = {
  enxada: [2, 5, 7, 11],
  regador: [1, 2, 3, 5],
}

/** The fishing rod's key in `doc.tools.tiers`: its tiers are the rods of Ana's shop (RODS, #328), not the forge's. */
export const ROD_TOOL = 'vara' as const
