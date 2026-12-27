import {
  hitsToBreak,
  MINE_ENERGY_PER_HIT,
  MINE_FLOORS_PER_BAND,
  MINE_BIG_ROCK_SHARE,
  MINE_ORE_MIN_PICKAXE_TIER,
  MINE_ORES,
  MINE_ROCK_SIZE,
  MINE_ROCKS_PER_FLOOR,
  oreOdds,
  PASSAGE_ROCK,
  yieldOfRock,
  type MineOre,
  type MineRockSize,
} from './constants'
import { hasPassageRock } from './passage'
import { itemOfOre, ORE_SELL_PRICE } from './ores'

/** The Níveis gold sells for before anything spends it: from the prata pickaxe to the gold tools. */
export const GOLD_SELL_LEVELS = { from: 22, to: 35 } as const

/** Réis one unit of this ore sells for (0 where it does not sell). */
function sellPriceOf(ore: MineOre): number {
  return ORE_SELL_PRICE[itemOfOre(ore)] ?? 0
}

/**
 * Réis per energy of the best mine trip for an ore: only big rocks of it, each giving its most, walking free. Any real
 * trip (other rocks, the passage rock) pays less.
 */
export function oreReisPerEnergy(ore: MineOre, pickaxeTier: number): number {
  const rock = { ore, size: MINE_ROCK_SIZE.big }
  return (sellPriceOf(ore) * yieldOfRock(rock).max) / (hitsToBreak(rock, pickaxeTier) * MINE_ENERGY_PER_HIT)
}

/** What a player alone gets, on an average day, from the rocks of a floor that sell, and the energy it takes. */
function floorIncome(floor: number, pickaxeTier: number): { reis: number; energy: number } {
  const odds = oreOdds(floor)
  let reis = 0
  let energy = hasPassageRock(floor) ? PASSAGE_ROCK.hits * PASSAGE_ROCK.energyPerHit : 0
  for (const ore of MINE_ORES) {
    if (sellPriceOf(ore) === 0 || pickaxeTier < MINE_ORE_MIN_PICKAXE_TIER[ore]) continue
    for (const [size, share] of SIZE_SHARES) {
      const rocks = MINE_ROCKS_PER_FLOOR * (odds[ore] / 100) * share
      const { min, max } = yieldOfRock({ ore, size })
      reis += rocks * ((min + max) / 2) * sellPriceOf(ore)
      energy += rocks * hitsToBreak({ ore, size }, pickaxeTier) * MINE_ENERGY_PER_HIT
    }
  }
  return { reis, energy }
}

const SIZE_SHARES: readonly (readonly [size: MineRockSize, share: number])[] = [
  [MINE_ROCK_SIZE.small, 1 - MINE_BIG_ROCK_SHARE],
  [MINE_ROCK_SIZE.big, MINE_BIG_ROCK_SHARE],
]

/** The same for the five floors of a band (0 to 5), cleared alone in one day. */
export function bandIncome(band: number, pickaxeTier: number): { reis: number; energy: number } {
  const total = { reis: 0, energy: 0 }
  for (let i = 1; i <= MINE_FLOORS_PER_BAND; i++) {
    const { reis, energy } = floorIncome(band * MINE_FLOORS_PER_BAND + i, pickaxeTier)
    total.reis += reis
    total.energy += energy
  }
  return total
}
