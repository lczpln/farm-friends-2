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
 * Dona Cida's upgrades per tool, bronze, prata, ouro in order (decided 2026-12-12 and 2026-12-15, #170): the can's
 * Nível 6 / 13 / 25 for 1,000 / 10,000 / 80,000 réis, and so on; entry i takes the tool from tier i to tier i + 1.
 */
export const FORGE_UPGRADES: Readonly<Record<ForgeTool, readonly ForgeTier[]>> = {
  regador: [
    { level: 6, reis: 1_000, bars: FORGE_BARS.bronze },
    { level: 13, reis: 10_000, bars: FORGE_BARS.prata },
    { level: 25, reis: 80_000, bars: FORGE_BARS.ouro },
  ],
  enxada: [
    { level: 8, reis: 1_500, bars: FORGE_BARS.bronze },
    { level: 14, reis: 14_000, bars: FORGE_BARS.prata },
    { level: 26, reis: 90_000, bars: FORGE_BARS.ouro },
  ],
  picareta: [
    { level: 10, reis: 2_500, bars: FORGE_BARS.bronze },
    { level: 15, reis: 17_000, bars: FORGE_BARS.prata },
    { level: 27, reis: 100_000, bars: FORGE_BARS.ouro },
  ],
  machado: [
    { level: 11, reis: 3_000, bars: FORGE_BARS.bronze },
    { level: 16, reis: 20_000, bars: FORGE_BARS.prata },
    { level: 28, reis: 110_000, bars: FORGE_BARS.ouro },
  ],
}
