/**
 * A Lavra, the shared mine (docs/design/mine.md): the numbers the owner approved on 2026-12-15. Every mine rule reads
 * them from here; the mine's rooms, rocks, tools and smelting never carry their own copies.
 */

import { FORGE_UPGRADES } from '../constants/tools'

export const MINE_ORE = { stone: 'stone', copper: 'copper', silver: 'silver', gold: 'gold' } as const
export type MineOre = (typeof MINE_ORE)[keyof typeof MINE_ORE]

/** The ores in the order their odds are drawn; stone is what is left after the others. */
export const MINE_ORES: readonly MineOre[] = [MINE_ORE.copper, MINE_ORE.silver, MINE_ORE.gold, MINE_ORE.stone]

export const MINE_FLOORS = 15
export const MINE_FLOORS_PER_BAND = 5
export const MINE_BANDS = MINE_FLOORS / MINE_FLOORS_PER_BAND

/** The band (0 to 2) a floor (1 to 15) belongs to. */
export function bandOfFloor(floor: number): number {
  return Math.floor((floor - 1) / MINE_FLOORS_PER_BAND)
}

/** The cart stops at these floors. */
export const MINE_CART_STOPS: readonly number[] = [1, 6, 11]

/**
 * Rocks per floor. Each draws its ore from the floor's odds and its size follows the ore (Lucas 2026-12-18, #181):
 * the shallow floors have only small rocks, the deepest about 4 big ones in 10.
 */
export const MINE_ROCKS_PER_FLOOR = 10

/** Hits to break a rock: small rocks 2, big rocks 4. */
export const MINE_HITS = { small: 2, big: 4 } as const

/** Which ores sit on small rocks and which on big ones. */
export const MINE_ROCK_SIZE: Readonly<Record<MineOre, 'small' | 'big'>> = {
  stone: 'small',
  copper: 'small',
  silver: 'big',
  gold: 'big',
}

/** Units one broken rock gives, inclusive range. */
export const MINE_YIELD: Readonly<Record<MineOre, { min: number; max: number }>> = {
  stone: { min: 1, max: 3 },
  copper: { min: 1, max: 2 },
  silver: { min: 1, max: 2 },
  gold: { min: 1, max: 1 },
}

/** Energy per pickaxe hit; walking in the mine is free. */
export const MINE_ENERGY_PER_HIT = 2

/** Pickaxe tier (0 iron, 1 bronze, 2 prata) a rock's ore asks for: iron breaks stone and copper. */
export const MINE_ORE_MIN_PICKAXE_TIER: Readonly<Record<MineOre, number>> = {
  stone: 0,
  copper: 0,
  silver: 1,
  gold: 2,
}

/** The Nível each pickaxe tier (1 bronze, 2 prata, 3 ouro) opens at: Dona Cida's forge table, never a copy (#407). */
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

/** The share (percent) of rocks on floor `floor` (1 to 15) that hold each ore; stone gets the rest. */
export function oreOdds(floor: number): Readonly<Record<MineOre, number>> {
  const copper = floor <= 7 ? 20 + (floor - 1) * 2.5 : 35 - (floor - 7)
  const silver = floor < 4 ? 0 : floor <= 5 ? 3 * (floor - 3) : 6 + (floor - 5) * 1.9
  const gold = floor < 9 ? 0 : 2 + (floor - 9) * 1.67
  return { copper, silver, gold, stone: 100 - copper - silver - gold }
}

/** The pickaxe a rock's ore asks for: its tier and the Nível Dona Cida's forge opens it at (0 for the starting iron). */
export function pickaxeForOre(ore: MineOre): { tier: number; level: number } {
  const tier = MINE_ORE_MIN_PICKAXE_TIER[ore]
  return { tier, level: PICKAXE_TIER_LEVEL[tier] ?? 0 }
}
