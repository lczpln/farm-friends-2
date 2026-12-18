import { MINE_ENERGY_PER_HIT, MINE_ORE, MINE_YIELD } from './constants'
import { hitsToBreak } from './mineRocks'
import { GOLD_ORE_SELL_PRICE } from './ores'

/** The Níveis gold sells for before anything spends it: from the prata pickaxe to the gold tools. */
export const GOLD_SELL_LEVELS = { from: 22, to: 35 } as const

/**
 * Réis per energy of the best mine trip for gold: only gold rocks, each giving its most ore, walking free. Any real
 * trip (other rocks, the passage rock) pays less.
 */
export function goldReisPerEnergy(price: number = GOLD_ORE_SELL_PRICE): number {
  const energy = hitsToBreak(MINE_ORE.gold) * MINE_ENERGY_PER_HIT
  return (price * MINE_YIELD.gold.max) / energy
}
