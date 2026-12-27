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
import { BAR_SELL_PRICE } from '../items/bars'
import { BAR_OF_ORE, SMELT, smeltPrice } from '../village/smelt'
import { hasPassageRock } from './passage'
import { itemOfOre, ORE_SELL_PRICE } from './ores'

/** The Níveis gold sells for before anything spends it: from the prata pickaxe to the gold tools. */
export const GOLD_SELL_LEVELS = { from: 22, to: 35 } as const

/** What one unit of an ore is worth to who digs it. */
export type OreWorth = (ore: MineOre) => number

/** Réis one unit of this ore sells for as it comes from the rock (0 for plain stone, which is no ore). */
export const soldRaw: OreWorth = (ore) => ORE_SELL_PRICE[itemOfOre(ore)] ?? 0

/** Réis one unit brings as part of a bar, Dona Cida's fee paid; what makes no bar sells as it is. */
export const soldAsBar: OreWorth = (ore) => {
  const itemId = itemOfOre(ore)
  const bar = BAR_OF_ORE[itemId]
  return bar === undefined ? soldRaw(ore) : (BAR_SELL_PRICE[bar]! - smeltPrice(itemId, 1)) / SMELT.oresPerBar
}

/**
 * Réis per energy of the best mine trip for an ore: only the size of rock that pays best, each giving its most, walking
 * free. Any real trip (other rocks, the passage rock) pays less.
 */
export function oreReisPerEnergy(ore: MineOre, pickaxeTier: number, worth: OreWorth = soldRaw): number {
  return Math.max(
    ...Object.values(MINE_ROCK_SIZE).map((size) => {
      const rock = { ore, size }
      return (worth(ore) * yieldOfRock(rock).max) / (hitsToBreak(rock, pickaxeTier) * MINE_ENERGY_PER_HIT)
    }),
  )
}

/** What a player alone gets, on an average day, from the rocks of a floor that sell, and the energy it takes. */
function floorIncome(floor: number, pickaxeTier: number, worth: OreWorth): { reis: number; energy: number } {
  const odds = oreOdds(floor)
  let reis = 0
  let energy = hasPassageRock(floor) ? PASSAGE_ROCK.hits * PASSAGE_ROCK.energyPerHit : 0
  for (const ore of MINE_ORES) {
    if (worth(ore) === 0 || pickaxeTier < MINE_ORE_MIN_PICKAXE_TIER[ore]) continue
    for (const [size, share] of SIZE_SHARES) {
      const rocks = MINE_ROCKS_PER_FLOOR * (odds[ore] / 100) * share
      const { min, max } = yieldOfRock({ ore, size })
      reis += rocks * ((min + max) / 2) * worth(ore)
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
export function bandIncome(
  band: number,
  pickaxeTier: number,
  worth: OreWorth = soldRaw,
): { reis: number; energy: number } {
  const total = { reis: 0, energy: 0 }
  for (let i = 1; i <= MINE_FLOORS_PER_BAND; i++) {
    const { reis, energy } = floorIncome(band * MINE_FLOORS_PER_BAND + i, pickaxeTier, worth)
    total.reis += reis
    total.energy += energy
  }
  return total
}
