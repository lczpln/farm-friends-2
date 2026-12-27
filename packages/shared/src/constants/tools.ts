/** Waterings the can holds by tier: ferro (start), bronze, prata, ouro (economy-balance.md, decided), diamante (Lucas 2026-12-27). */
export const WATERING_CAN_CHARGES: readonly number[] = [10, 20, 40, 80, 160]

/** A tool tier Dona Cida's forge sells (#170): from this Nível, for these réis and this metal (or gem). */
export interface ForgeTier {
  level: number
  reis: number
  material: { itemId: string; qty: number }
}

/** What each tier is made of, whatever the tool: bars (#170), and cut diamonds for the last (Lucas 2026-12-27). */
const FORGE_MATERIAL = {
  bronze: { itemId: 'barra-cobre', qty: 3 },
  prata: { itemId: 'barra-prata', qty: 6 },
  ouro: { itemId: 'barra-ouro', qty: 10 },
  diamante: { itemId: 'gema-diamante', qty: 5 },
} as const

/** The tools the forge upgrades (the rod moved to Ana's fishing shop, #328; the foice has no tiers). */
export const FORGE_TOOLS = ['regador', 'enxada', 'picareta', 'machado'] as const
export type ForgeTool = (typeof FORGE_TOOLS)[number]

/**
 * Dona Cida's upgrades per tool, bronze, prata, ouro, diamante in order (prices decided 2026-12-12 and 2026-12-15, #170; levels
 * moved 2026-12-17, #407, so the forge keeps selling past Nível 28): the can's Nível 6 / 16 / 35 for 1,000 / 10,000 /
 * 80,000 réis, and so on. The diamond tools (Lucas 2026-12-27) come after the gold pickaxe that finds their gems; entry i takes the tool from tier i to tier i + 1. Every screen and rule reads the levels here.
 */
export const FORGE_UPGRADES: Readonly<Record<ForgeTool, readonly ForgeTier[]>> = {
  regador: [
    { level: 6, reis: 1_000, material: FORGE_MATERIAL.bronze },
    { level: 16, reis: 10_000, material: FORGE_MATERIAL.prata },
    { level: 35, reis: 80_000, material: FORGE_MATERIAL.ouro },
    { level: 45, reis: 200_000, material: FORGE_MATERIAL.diamante },
  ],
  enxada: [
    { level: 8, reis: 1_500, material: FORGE_MATERIAL.bronze },
    { level: 19, reis: 14_000, material: FORGE_MATERIAL.prata },
    { level: 37, reis: 90_000, material: FORGE_MATERIAL.ouro },
    { level: 47, reis: 220_000, material: FORGE_MATERIAL.diamante },
  ],
  picareta: [
    { level: 10, reis: 2_500, material: FORGE_MATERIAL.bronze },
    { level: 22, reis: 17_000, material: FORGE_MATERIAL.prata },
    { level: 41, reis: 100_000, material: FORGE_MATERIAL.ouro },
    { level: 50, reis: 250_000, material: FORGE_MATERIAL.diamante },
  ],
  machado: [
    { level: 11, reis: 3_000, material: FORGE_MATERIAL.bronze },
    { level: 25, reis: 20_000, material: FORGE_MATERIAL.prata },
    { level: 43, reis: 110_000, material: FORGE_MATERIAL.ouro },
    { level: 52, reis: 280_000, material: FORGE_MATERIAL.diamante },
  ],
}

/**
 * Work areas of the hoe and the can (#401, owner 2026-12-17): each tier opens the next shape, picked on the tool chip.
 * Entry i is the shape tier i unlocks (ferro: one plot, bronze: a line of 3, prata: a cross of 5, ouro: a 3x3,
 * diamante: a 5x5, Lucas 2026-12-27).
 */
export const WORK_AREA_SHAPES = ['one', 'line', 'cross', 'square', 'block'] as const
export type WorkAreaShape = (typeof WORK_AREA_SHAPES)[number]

/** The tools that work an area. */
export const AREA_TOOLS = ['enxada', 'regador'] as const
export type AreaTool = (typeof AREA_TOOLS)[number]

/**
 * Energy one tap of each shape costs, in WORK_AREA_SHAPES order (#401, "Gostei, pode aprovar"): more per tap, less per
 * plot than one by one. Entry 0 is a single plot's cost (ENERGY_COST.till / water).
 */
export const WORK_AREA_ENERGY: Readonly<Record<AreaTool, readonly number[]>> = {
  enxada: [2, 5, 7, 11, 18],
  regador: [1, 2, 3, 5, 8],
}

/** The fishing rod's key in `doc.tools.tiers`: its tiers are the rods of Ana's shop (RODS, #328), not the forge's. */
export const ROD_TOOL = 'vara' as const
