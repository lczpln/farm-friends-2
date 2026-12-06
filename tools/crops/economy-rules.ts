/**
 * Numbers of the daily economy (docs/design/crops-balance.md section 6, levels.md): energy costs, gathering,
 * spending on plots and repairs, the farm level and the crafts. Pure data + formulas; economy-sim.ts plays them.
 * Energy costs are decided (section 5); the rest are proposals.
 */
import { type CropRow, build } from './ladder'
import { xpForLevel } from './progress'

export const LEVEL_SCALE = 8 // XP curve multiplier: x8 with rested XP keeps the casual's last crop near day 30

export const CROPS = build()

// --- Energy (decided, section 5) ---
export type EnergyAction = 'plant' | 'water' | 'till' | 'cut_small' | 'cut_big' | 'rock' | 'cast'
export const ENERGY: Readonly<Record<EnergyAction, number>> = {
  plant: 2,
  water: 1,
  till: 2,
  cut_small: 4,
  cut_big: 8,
  rock: 4,
  cast: 2,
}
export const AWAKE_REGEN = 0.5 // energy per minute awake (decided, Lucas 2026-12-06)
export const SLEEP_REGEN = 1.0 // energy per minute in bed at any hour (night, nap, logged out in bed), times the bed
export const MAT_BED = 1.1 // the starting bed (esteira); better beds in items-catalogue.ts
export const MAX_NAP_MINUTES = 10 // out of energy with work waiting, the non-stop player lies down this long at most
export const NAP_UNTIL_SHARE = 0.9 // ... or until the bar is this full

// --- Gathering (proposal) ---
export type Biome = 'mata' | 'serra' | 'rio' | 'campo'
/** Trees and rocks on a farm by biome: [small trees, big trees, rocks]. Big trees need the iron axe. */
export const NODES: Readonly<Record<Biome, readonly [small: number, big: number, rocks: number]>> = {
  mata: [30, 10, 10],
  serra: [15, 5, 30],
  rio: [10, 3, 12],
  campo: [6, 1, 15],
}
export const WOOD_SMALL = 3
export const WOOD_BIG = 10
export const STONE_PER_ROCK = 2
export const REGROW_DAYS_SMALL = 3
export const REGROW_DAYS_BIG = 7
export const ROCK_RESPAWN_DAYS = 2
export const IRON_AXE_LEVEL = 10
export const FISH_CATCH_RATE = 0.7
export const FISH_VALUE = 12 // réis per fish sold (common fish, first rod)
export const CAST_MINUTES = 0.5 // one cast with the minigame
/** Village fair (Tia Lurdinha): sells materials a biome lacks, dear and with a daily limit, so trading with players
 * stays the better deal. */
export type Material = 'wood' | 'stone'
export const FAIR_PRICE: Readonly<Record<Material, number>> = { wood: 15, stone: 20 }
export const FAIR_DAILY_LIMIT = 40 // units of each per day

// --- Spending (proposal) ---
export const START_PLOTS = 4
export const MAX_PLOTS = 20
export const PLOT_COST_BASE = 40 // coins for the k-th extra plot: base * growth^k
export const PLOT_COST_GROWTH = 1.45
export const PLOT_WOOD = 2 // clearing also needs a little wood (fence posts)
export const PLOTS_PER_LEVEL = 0.5 // the uncle's letter allows +1 plot every 2 levels
export type Repair = readonly [name: string, level: number, wood: number, stone: number]
/**
 * Repairs in unlock order. Bridge opens fishing (rio farms fish from day 1). Coins: REPAIR_DAYS_OF_INCOME days of
 * what a casual player earns per day at that level (measured with this sim, rested XP on, curve x8), so a repair
 * always feels like a goal and money never piles up while repairs remain.
 */
export const REPAIRS: readonly Repair[] = [
  ['poço', 2, 10, 20],
  ['cerca', 4, 30, 0],
  ['celeiro', 7, 60, 30],
  ['ponte', 10, 50, 40],
  ['monjolo', 13, 40, 60],
  ['forno', 16, 30, 100],
  ['casa', 20, 150, 150],
  ['estufa', 25, 60, 50],
  ['engenho', 30, 120, 80],
  ['viveiro', 33, 80, 60],
  ['bica', 36, 60, 120],
]
export const CASUAL_INCOME_PER_DAY: ReadonlyMap<number, number> = new Map([
  [2, 200],
  [4, 700],
  [7, 1_600],
  [10, 4_500],
  [13, 12_000],
  [16, 20_000],
  [20, 43_000],
  [25, 100_000],
  [30, 120_000],
  [33, 170_000],
  [36, 200_000],
])
export const REPAIR_DAYS_OF_INCOME = 1.5

export function repairCoins(level: number): number {
  const income = CASUAL_INCOME_PER_DAY.get(level)
  if (income === undefined) throw new Error(`no measured income at level ${level}`)
  return Math.trunc(REPAIR_DAYS_OF_INCOME * income)
}

// --- Level and crafts (proposal, docs/design/levels.md) ---
// The farm level (Nível) is the only gate for the farm: seeds, repairs, tool tiers, energy. Every kind of work feeds
// it: harvests give their crop XP; work outside farming gives SIDE_XP_SHARE of the XP per energy of the newest seed
// unlocked, per energy of the action (base cost, so a better tool never lowers XP). Crafts (ofícios: pesca, cozinha,
// lenha, mineração) measure how well the player does one activity. All four share one curve (cooking uses it too,
// items-catalogue.ts); the three gathering crafts grow by base energy spent. Trees and rocks are limited per farm,
// so wood and stone give more craft XP per energy than fishing, which is unlimited.
export const SIDE_XP_SHARE = 0.1
export type GatherAction = 'cut_small' | 'cut_big' | 'rock' | 'cast'
export type Craft = 'pesca' | 'lenha' | 'mineração'
export const CRAFT_OF: Readonly<Record<GatherAction, Craft>> = {
  cut_small: 'lenha',
  cut_big: 'lenha',
  rock: 'mineração',
  cast: 'pesca',
}
export const CRAFT_XP_PER_ENERGY: Readonly<Record<Craft, number>> = { pesca: 0.35, lenha: 1.0, mineração: 1.5 }
export const CRAFTS = Object.keys(CRAFT_XP_PER_ENERGY) as Craft[]
export const CRAFT_XP_BASE = 20 // total craft XP for craft level L = CRAFT_XP_BASE x (L - 1)^2
export const CRAFT_MAX_LEVEL = 10
/** The craft each biome's land favours. */
export const BIOME_CRAFT: Readonly<Partial<Record<Biome, Craft>>> = { mata: 'lenha', serra: 'mineração', rio: 'pesca' }

/** XP per energy of the newest seed unlocked: planting plus one watering. */
export function cropXpPerEnergy(level: number): number {
  let newest: CropRow | undefined
  for (const c of CROPS) if (c.level <= level && (!newest || c.level > newest.level)) newest = c
  if (!newest) throw new Error(`no crop unlocked at level ${level}`)
  return newest.xp / (ENERGY.plant + ENERGY.water)
}

export function craftLevel(xp: number): number {
  let level = 1
  while (level < CRAFT_MAX_LEVEL && CRAFT_XP_BASE * level ** 2 <= xp) level += 1
  return level
}

// --- Rested XP (proposal): time away fills a bonus pool; harvest XP counts double while it lasts ---
export const RESTED_SPAN_PER_HOUR = 0.04 // share of the current level's XP span added per offline hour
export const RESTED_CAP_SPANS = 1.0 // pool holds at most one level span

export function levelSpan(level: number): number {
  return xpForLevel(level + 1, LEVEL_SCALE) - xpForLevel(level, LEVEL_SCALE)
}
