/** Nível, XP and energy per Nível, read from the progress and energy rules. */
import {
  ENERGY_BASE_MAX,
  ENERGY_COST,
  ENERGY_MAX_STEP,
  ENERGY_MAX_STEP_AFTER_CAP,
  ENERGY_MAX_STEP_LEVELS,
  ENERGY_REGEN_ASLEEP_PER_MINUTE,
  ENERGY_REGEN_AWAKE_PER_MINUTE,
  ENERGY_SOFT_CAP,
  BED_SLEEP_MULTIPLIERS,
  levelSpan,
  maxEnergyForLevel,
  totalXpToReach,
} from '@ff2/shared'
import { FIRST_LEVEL, LAST_LEVEL, XP_BLOCK_LEVELS } from '../constants'

export interface LevelRow {
  level: number
  /** XP needed inside this Nível to reach the next. */
  span: number
  /** Total XP from Nível 1 to reach this Nível. */
  total: number
  maxEnergy: number
}

export function levelRows(first = FIRST_LEVEL, last = LAST_LEVEL): LevelRow[] {
  const rows: LevelRow[] = []
  for (let level = first; level <= last; level++) {
    rows.push({ level, span: levelSpan(level), total: totalXpToReach(level), maxEnergy: maxEnergyForLevel(level) })
  }
  return rows
}

/** The rows cut into blocks of `XP_BLOCK_LEVELS` Níveis, one table each. */
export function levelBlocks(rows: readonly LevelRow[] = levelRows()): LevelRow[][] {
  const blocks: LevelRow[][] = []
  for (let at = 0; at < rows.length; at += XP_BLOCK_LEVELS) blocks.push(rows.slice(at, at + XP_BLOCK_LEVELS))
  return blocks
}

/** The first Níveis at which the energy bar grows past the soft cap's step, for the energy text. */
export const energyFacts = {
  base: ENERGY_BASE_MAX,
  step: ENERGY_MAX_STEP,
  everyLevels: ENERGY_MAX_STEP_LEVELS,
  softCap: ENERGY_SOFT_CAP,
  stepAfterCap: ENERGY_MAX_STEP_AFTER_CAP,
  awakePerMinute: ENERGY_REGEN_AWAKE_PER_MINUTE,
  asleepPerMinute: ENERGY_REGEN_ASLEEP_PER_MINUTE,
  firstBed: BED_SLEEP_MULTIPLIERS[0] ?? 1,
  costs: ENERGY_COST,
} as const
