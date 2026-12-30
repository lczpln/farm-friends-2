/** The mine's numbers, read from the mine rules. */
import {
  FORGE_UPGRADES,
  MINE_CART_STOPS,
  MINE_ENTRANCE_FLOOR,
  MINE_ENERGY_PER_HIT,
  MINE_FLOORS,
  MINE_FLOOR_PLAYERS,
  MINE_BIG_ROCK_ADDS,
  MINE_BIG_ROCK_SHARE,
  MINE_OPEN_LEVEL,
  MINE_ORES,
  MINE_ORE_MIN_PICKAXE_TIER,
  MINE_REROLL_HOUR,
  MINE_ROCKS_PER_FLOOR,
  MINE_ROCK_SIZE,
  MINE_YIELD,
  hitsToBreak,
  ORE_ITEM_NAMES,
  PASSAGE_ROCK,
  itemInfo,
  itemOfOre,
  oreOdds,
  type MineOre,
} from '@ff2/shared'
import { MINE } from '../texts'

/** Every pickaxe tier, the starting iron first. */
export const PICKAXE_TIERS: readonly number[] = [0, ...FORGE_UPGRADES.picareta.map((_, index) => index + 1)]

export interface OreRow {
  ore: MineOre
  icon: string
  itemName: string
  /** Hits on a small rock by pickaxe tier; undefined where the pickaxe is too weak. */
  hits: (number | undefined)[]
  yield: { min: number; max: number }
  /** The first and the last floor it is found on. */
  floors: { first: number; last: number }
  /** Pickaxe tier it asks for: 0 iron, 1 bronze, 2 prata, 3 ouro. */
  pickaxeTier: number
  /** What Danilo pays for one. */
  price: number
}

export function oreRows(): OreRow[] {
  return MINE_ORES.map((ore) => ({
    ore,
    icon: itemOfOre(ore),
    itemName: ORE_ITEM_NAMES[itemOfOre(ore)] ?? MINE.plainRock,
    hits: PICKAXE_TIERS.map((tier) =>
      tier < MINE_ORE_MIN_PICKAXE_TIER[ore] ? undefined : hitsToBreak({ ore, size: MINE_ROCK_SIZE.small }, tier),
    ),
    yield: MINE_YIELD[ore],
    floors: floorsOf(ore),
    pickaxeTier: MINE_ORE_MIN_PICKAXE_TIER[ore],
    price: itemInfo(itemOfOre(ore))!.sellPrice,
  }))
}

/** The ore odds of every floor, in percent of the floor's rocks. */
export function floorOdds(): { floor: number; odds: Readonly<Record<MineOre, number>> }[] {
  return Array.from({ length: MINE_FLOORS }, (_, index) => ({ floor: index + 1, odds: oreOdds(index + 1) }))
}

/** The first floor each gem is found on. */
export const GEM_FROM_FLOOR = {
  amethyst: floorsOf('amethyst').first,
  topaz: floorsOf('topaz').first,
  diamond: floorsOf('diamond').first,
} as const

function floorsOf(ore: MineOre): { first: number; last: number } {
  const floors = floorOdds().filter(({ odds }) => odds[ore] > 0)
  return { first: floors[0]!.floor, last: floors.at(-1)!.floor }
}

export const mineFacts = {
  openLevel: MINE_OPEN_LEVEL,
  floors: MINE_FLOORS,
  entranceFloor: MINE_ENTRANCE_FLOOR,
  cartStops: MINE_CART_STOPS,
  rocks: MINE_ROCKS_PER_FLOOR,
  bigShare: MINE_BIG_ROCK_SHARE,
  bigAdds: MINE_BIG_ROCK_ADDS,
  energyPerHit: MINE_ENERGY_PER_HIT,
  rerollHour: MINE_REROLL_HOUR,
  floorPlayers: MINE_FLOOR_PLAYERS,
  passage: PASSAGE_ROCK,
} as const
