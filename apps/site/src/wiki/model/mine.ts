/** The mine's numbers, read from the mine rules. */
import {
  MINE_CART_STOPS,
  MINE_ENERGY_PER_HIT,
  MINE_FLOORS,
  MINE_FLOORS_PER_BAND,
  MINE_FLOOR_PLAYERS,
  MINE_HITS,
  MINE_OPEN_LEVEL,
  MINE_ORES,
  MINE_ORE_MIN_PICKAXE_TIER,
  MINE_REROLL_HOUR,
  MINE_ROCKS_PER_FLOOR,
  MINE_ROCK_SIZE,
  MINE_YIELD,
  ORE_ITEM_NAMES,
  PASSAGE_ROCK,
  itemOfOre,
  oreOdds,
  type MineOre,
} from '@ff2/shared'

export interface OreRow {
  ore: MineOre
  itemName: string
  size: 'small' | 'big'
  hits: number
  yield: { min: number; max: number }
  /** Pickaxe tier it asks for: 0 iron, 1 bronze, 2 prata. */
  pickaxeTier: number
}

export function oreRows(): OreRow[] {
  return MINE_ORES.map((ore) => ({
    ore,
    itemName: ORE_ITEM_NAMES[itemOfOre(ore)] ?? ore,
    size: MINE_ROCK_SIZE[ore],
    hits: MINE_HITS[MINE_ROCK_SIZE[ore]],
    yield: MINE_YIELD[ore],
    pickaxeTier: MINE_ORE_MIN_PICKAXE_TIER[ore],
  }))
}

/** The ore odds of every floor, in percent of the floor's rocks. */
export function floorOdds(): { floor: number; odds: Readonly<Record<MineOre, number>> }[] {
  return Array.from({ length: MINE_FLOORS }, (_, index) => ({ floor: index + 1, odds: oreOdds(index + 1) }))
}

export const mineFacts = {
  openLevel: MINE_OPEN_LEVEL,
  floors: MINE_FLOORS,
  floorsPerBand: MINE_FLOORS_PER_BAND,
  cartStops: MINE_CART_STOPS,
  rocks: MINE_ROCKS_PER_FLOOR,
  hits: MINE_HITS,
  energyPerHit: MINE_ENERGY_PER_HIT,
  rerollHour: MINE_REROLL_HOUR,
  floorPlayers: MINE_FLOOR_PLAYERS,
  passage: PASSAGE_ROCK,
} as const
