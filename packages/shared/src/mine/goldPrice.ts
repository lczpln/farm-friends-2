import { hitsToBreak, MINE_ENERGY_PER_HIT, MINE_ORE, MINE_ROCK_SIZE, yieldOfRock } from './constants'
import { GOLD_ORE_SELL_PRICE } from './ores'

/** The Níveis gold sells for before anything spends it: from the prata pickaxe to the gold tools. */
export const GOLD_SELL_LEVELS = { from: 22, to: 35 } as const

/**
 * Réis per energy of the best mine trip for gold: only big gold rocks, each giving its most ore, walking free. Any real
 * trip (other rocks, the passage rock) pays less.
 */
export function goldReisPerEnergy(pickaxeTier: number, price: number = GOLD_ORE_SELL_PRICE): number {
  const rock = { ore: MINE_ORE.gold, size: MINE_ROCK_SIZE.big }
  return (price * yieldOfRock(rock).max) / (hitsToBreak(rock, pickaxeTier) * MINE_ENERGY_PER_HIT)
}
