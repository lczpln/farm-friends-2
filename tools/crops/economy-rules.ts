/**
 * Numbers of the daily economy (docs/design/crops-balance.md section 6, levels.md): energy costs, gathering,
 * spending on plots and repairs and the farm level (one Nível, #404). Pure data + formulas; economy-sim.ts plays them.
 * Energy costs are decided (section 5); the rest are proposals.
 */
import {
  BED_SLEEP_MULTIPLIERS,
  CASUAL_INCOME_PER_DAY,
  ENERGY_COST,
  ENERGY_REGEN_ASLEEP_PER_MINUTE,
  ENERGY_REGEN_AWAKE_PER_MINUTE,
  REPAIRS,
  SIDE_XP_SHARE,
} from '@ff2/shared'
import { GAME_CROPS, LADDER_CROPS } from './game-crops'
import { type CropRow } from './ladder'

export const CROPS = GAME_CROPS

// --- Energy (decided, section 5) ---
export type EnergyAction = 'plant' | 'water' | 'till' | 'cut_small' | 'cut_big' | 'rock' | 'cast'
export const ENERGY: Readonly<Record<EnergyAction, number>> = {
  plant: ENERGY_COST.plant,
  water: ENERGY_COST.water,
  till: ENERGY_COST.till,
  cut_small: 4,
  cut_big: 8,
  rock: 4,
  cast: 2,
}
export const AWAKE_REGEN = ENERGY_REGEN_AWAKE_PER_MINUTE // decided, Lucas 2026-12-06
export const SLEEP_REGEN = ENERGY_REGEN_ASLEEP_PER_MINUTE // energy per minute in bed at any hour (night, nap, logged out in bed), times the bed
export const MAT_BED = BED_SLEEP_MULTIPLIERS[0]! // the starting bed (esteira); better beds in items-catalogue.ts
export const MAX_NAP_MINUTES = 10 // out of energy with work waiting, the non-stop player lies down this long at most
export const NAP_UNTIL_SHARE = 0.9 // ... or until the bar is this full

// --- Gathering (proposal) ---
export type Biome = 'mata' | 'serra' | 'rio' | 'campo'
/** Trees and rocks on a farm by biome: [small trees, big trees, rocks]. Big trees need the bronze axe. */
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
/** One step of Tio Cedinho's repairs, in unlock order: the shared table (#271) flattened, one entry per level. */
export interface RepairStep {
  /** The repair's id, the workshop it opens. */
  name: string
  /** Unique per step: the id, then "<id> 2", "<id> 3" for its upgrades. */
  key: string
  level: number
  wood: number
  stone: number
  coins: number
  hours: number
}
export const REPAIR_STEPS: readonly RepairStep[] = Object.entries(REPAIRS)
  .flatMap(([name, levels]) =>
    levels.map((step, index) => ({
      name,
      key: index === 0 ? name : `${name} ${index + 1}`,
      level: step.nivel,
      wood: step.wood,
      stone: step.stone,
      coins: step.reis,
      hours: step.hours,
    })),
  )
  .sort((x, y) => x.level - y.level)
// The DAY table lives in the game's shared rules (the order board reads it, #194).
export { CASUAL_INCOME_PER_DAY }

// --- Level (docs/design/levels.md, one Nível since #404) ---
// The farm level (Nível) is the only level and the only gate for the farm: seeds, repairs, tool tiers, energy. Every
// kind of work feeds it: harvests give their crop XP; work outside farming (cut, break, mine, cast) gives
// SIDE_XP_SHARE (@ff2/shared) of the XP per energy of the newest seed unlocked, per energy of the action (base cost,
// so a better tool never lowers XP). No crafts (ofícios).
export { SIDE_XP_SHARE }
export type GatherAction = 'cut_small' | 'cut_big' | 'rock' | 'cast'

/** XP per energy of the ladder's newest seed unlocked: planting plus one watering. */
export function cropXpPerEnergy(level: number): number {
  let newest: CropRow | undefined
  for (const c of LADDER_CROPS) if (c.level <= level && (!newest || c.level > newest.level)) newest = c
  if (!newest) throw new Error(`no crop unlocked at level ${level}`)
  return newest.xp / (ENERGY.plant + ENERGY.water)
}
