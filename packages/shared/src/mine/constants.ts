/**
 * A Lavra, the shared mine (docs/design/mine.md): the numbers the owner approved on 2026-12-15. Every mine rule reads
 * them from here; the mine's rooms, rocks, tools and smelting never carry their own copies.
 */

import { FORGE_UPGRADES } from '../constants/tools'

export const MINE_ORE = {
  stone: 'stone',
  copper: 'copper',
  silver: 'silver',
  gold: 'gold',
  amethyst: 'amethyst',
  topaz: 'topaz',
  diamond: 'diamond',
} as const
export type MineOre = (typeof MINE_ORE)[keyof typeof MINE_ORE]

/** The ores in the order their odds are drawn; stone is what is left after the others. */
export const MINE_ORES: readonly MineOre[] = [
  MINE_ORE.copper,
  MINE_ORE.silver,
  MINE_ORE.gold,
  MINE_ORE.amethyst,
  MINE_ORE.topaz,
  MINE_ORE.diamond,
  MINE_ORE.stone,
]

export const MINE_FLOORS = 30
/** The floor behind the mine's mouth, the only one with a way out to the forest (Lucas 2026-12-27). */
export const MINE_ENTRANCE_FLOOR = 1
export const MINE_FLOORS_PER_BAND = 5
export const MINE_BANDS = MINE_FLOORS / MINE_FLOORS_PER_BAND

/** The band (0 to 5) a floor (1 to 30) belongs to. */
export function bandOfFloor(floor: number): number {
  return Math.floor((floor - 1) / MINE_FLOORS_PER_BAND)
}

/** The cart stops at these floors. */
export const MINE_CART_STOPS: readonly number[] = [1, 6, 11, 16, 21, 26]

/** Rocks per floor. Each draws its ore from the floor's odds and, apart from it, its size (Lucas 2026-12-26). */
export const MINE_ROCKS_PER_FLOOR = 10

export const MINE_ROCK_SIZE = { small: 'small', big: 'big' } as const
export type MineRockSize = (typeof MINE_ROCK_SIZE)[keyof typeof MINE_ROCK_SIZE]

/** The share of rocks that are big, whatever they hold (Lucas 2026-12-26: the size is chance, any ore in either). */
export const MINE_BIG_ROCK_SHARE = 0.4

/**
 * Hits a small rock takes from the weakest pickaxe that breaks its ore: the harder the ore, the more (Lucas
 * 2026-12-26). Each pickaxe tier above that one saves a hit, never below MINE_LEAST_HITS.
 */
export const MINE_ORE_HITS: Readonly<Record<MineOre, number>> = {
  stone: 2,
  copper: 3,
  silver: 4,
  gold: 5,
  amethyst: 6,
  topaz: 7,
  diamond: 12,
}
export const MINE_LEAST_HITS = 1

/** What a big rock adds to a small one of the same ore: hits to break it, and units it gives. */
export const MINE_BIG_ROCK_ADDS = { hits: 2, units: 1 } as const

/** Units one broken small rock gives, inclusive range. */
export const MINE_YIELD: Readonly<Record<MineOre, { min: number; max: number }>> = {
  stone: { min: 1, max: 3 },
  copper: { min: 1, max: 2 },
  silver: { min: 1, max: 2 },
  gold: { min: 1, max: 1 },
  amethyst: { min: 1, max: 1 },
  topaz: { min: 1, max: 1 },
  diamond: { min: 1, max: 1 },
}

/** Energy per pickaxe hit; walking in the mine is free. */
export const MINE_ENERGY_PER_HIT = 2

/** Pickaxe tier (0 iron, 1 bronze, 2 prata, 3 ouro; 4 diamante opens nothing new) a rock's ore asks for: iron breaks stone and copper. */
export const MINE_ORE_MIN_PICKAXE_TIER: Readonly<Record<MineOre, number>> = {
  stone: 0,
  copper: 0,
  silver: 1,
  gold: 2,
  amethyst: 2,
  topaz: 3,
  diamond: 3,
}

/** Hits a rock takes to break with a pickaxe of this tier (one too weak for it counts as the weakest that breaks it). */
export function hitsToBreak({ ore, size }: { ore: MineOre; size: MineRockSize }, pickaxeTier: number): number {
  const tiersAbove = Math.max(0, pickaxeTier - MINE_ORE_MIN_PICKAXE_TIER[ore])
  const small = Math.max(MINE_LEAST_HITS, MINE_ORE_HITS[ore] - tiersAbove)
  return size === MINE_ROCK_SIZE.big ? small + MINE_BIG_ROCK_ADDS.hits : small
}

/** Units a broken rock gives, inclusive range. */
export function yieldOfRock({ ore, size }: { ore: MineOre; size: MineRockSize }): { min: number; max: number } {
  const { min, max } = MINE_YIELD[ore]
  const more = size === MINE_ROCK_SIZE.big ? MINE_BIG_ROCK_ADDS.units : 0
  return { min: min + more, max: max + more }
}

/** The Nível each pickaxe tier (1 bronze, 2 prata, 3 ouro, 4 diamante) opens at: Dona Cida's forge table, never a copy (#407). */
export const PICKAXE_TIER_LEVEL: Readonly<Record<number, number>> = Object.fromEntries(
  FORGE_UPGRADES.picareta.map((step, i) => [i + 1, step.level]),
)

/** The mine opens at this Nível, with a letter from Dona Cida. */
export const MINE_OPEN_LEVEL = 4

/** Every floor's rocks are drawn again at 05:00 Brasília, with the village bell. */
export const MINE_REROLL_HOUR = 5

/** Players in one copy of a floor; a second copy opens when it is full. */
export const MINE_FLOOR_PLAYERS = 30

/** The passage rock: 10 hits in total from everyone, 1 energy per hit. */
export const PASSAGE_ROCK = {
  hits: 10,
  energyPerHit: 1,
  /** What it is called when others are told of a blow on it (the day's rocks count from 0). */
  deedId: -1,
} as const

/** From this floor on, the gems take their share and `DEEP_ODDS` holds (Lucas 2026-12-26). */
export const DEEP_FROM_FLOOR = 16

/** A share that goes evenly from its first floor to the deepest one; nothing above its first floor. */
interface DeepShare {
  fromFloor: number
  first: number
  last: number
}

/**
 * Percent of rocks by ore on the deep floors. Gold thins out as the gems come in: the gems are mostly for selling, and
 * clearing the last five floors must stay well under a day's income from the garden (orePrice.test.ts).
 */
const DEEP_ODDS: Readonly<Record<Exclude<MineOre, 'stone'>, DeepShare>> = {
  copper: { fromFloor: DEEP_FROM_FLOOR, first: 26, last: 18 },
  silver: { fromFloor: DEEP_FROM_FLOOR, first: 25, last: 25 },
  gold: { fromFloor: DEEP_FROM_FLOOR, first: 10, last: 5 },
  amethyst: { fromFloor: DEEP_FROM_FLOOR, first: 3, last: 7 },
  topaz: { fromFloor: 21, first: 2, last: 5 },
  diamond: { fromFloor: 26, first: 1, last: 2 },
}

function deepShare(floor: number, { fromFloor, first, last }: DeepShare): number {
  if (floor < fromFloor) return 0
  return first + ((last - first) * (floor - fromFloor)) / (MINE_FLOORS - fromFloor)
}

/** The share (percent) of rocks on floor `floor` (1 to 30) that hold each ore, stone aside. */
function shareOfOres(floor: number): Record<Exclude<MineOre, 'stone'>, number> {
  if (floor >= DEEP_FROM_FLOOR)
    return {
      copper: deepShare(floor, DEEP_ODDS.copper),
      silver: deepShare(floor, DEEP_ODDS.silver),
      gold: deepShare(floor, DEEP_ODDS.gold),
      amethyst: deepShare(floor, DEEP_ODDS.amethyst),
      topaz: deepShare(floor, DEEP_ODDS.topaz),
      diamond: deepShare(floor, DEEP_ODDS.diamond),
    }
  return {
    copper: floor <= 7 ? 20 + (floor - 1) * 2.5 : 35 - (floor - 7),
    silver: floor < 4 ? 0 : floor <= 5 ? 3 * (floor - 3) : 6 + (floor - 5) * 1.9,
    gold: floor < 9 ? 0 : 2 + (floor - 9) * 1.67,
    amethyst: 0,
    topaz: 0,
    diamond: 0,
  }
}

/** The share (percent) of rocks on floor `floor` (1 to 30) that hold each ore; stone gets the rest. */
export function oreOdds(floor: number): Readonly<Record<MineOre, number>> {
  const ores = shareOfOres(floor)
  return { ...ores, stone: 100 - Object.values(ores).reduce((sum, share) => sum + share, 0) }
}

/** The pickaxe a rock's ore asks for: its tier and the Nível Dona Cida's forge opens it at (0 for the starting iron). */
export function pickaxeForOre(ore: MineOre): { tier: number; level: number } {
  const tier = MINE_ORE_MIN_PICKAXE_TIER[ore]
  return { tier, level: PICKAXE_TIER_LEVEL[tier] ?? 0 }
}
