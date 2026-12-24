import { MINUTE_MS } from '../constants/time'
import type { EnergyState, EpochMs } from '../player/PlayerDoc'

/**
 * Energy (design 6g, crops-balance.md section 5, decided 2026-12-06): a bar of 100 that grows 5 every 5 levels (Lucas,
 * 2026-12-11: +10 gave too much) until it reaches 150 at Nível 50, then only 1 every 5 levels, still with no cap
 * (Lucas, 2026-12-17, #408: the late game must not get easier with every level), regenerating at the same rate day
 * and night: 0.5 per minute awake, 1 per minute times the bed while asleep.
 * Only work costs energy; harvesting and walking are free.
 */
export const ENERGY_BASE_MAX = 100
export const ENERGY_MAX_STEP = 5
export const ENERGY_MAX_STEP_LEVELS = 5
/** The bar where the step shrinks to `ENERGY_MAX_STEP_AFTER_CAP` (reached at Nível 50). */
export const ENERGY_SOFT_CAP = 150
export const ENERGY_MAX_STEP_AFTER_CAP = 1
export const ENERGY_REGEN_AWAKE_PER_MINUTE = 0.5
export const ENERGY_REGEN_ASLEEP_PER_MINUTE = 1
/** Sleep regen multiplier by bed tier: esteira, cama de madeira, cama boa, a melhor cama (economy-balance.md). */
export const BED_SLEEP_MULTIPLIERS: readonly number[] = [1.1, 1.3, 1.6, 2]

/** Energy each kind of work costs (decided: plant 2, water 1, till 2; harvest free). */
export const ENERGY_COST = {
  till: 2,
  plant: 2,
  water: 1,
  harvest: 0,
} as const
export type EnergyWork = keyof typeof ENERGY_COST

/** Nível at which the bar reaches `ENERGY_SOFT_CAP`. */
const SOFT_CAP_LEVEL = ((ENERGY_SOFT_CAP - ENERGY_BASE_MAX) / ENERGY_MAX_STEP) * ENERGY_MAX_STEP_LEVELS

/** Under this share of the bar energy is low: the HUD's bar blinks and Tia Lurdinha notices. */
export const LOW_ENERGY_SHARE = 0.2

export function maxEnergyForLevel(level: number): number {
  if (level < SOFT_CAP_LEVEL) return ENERGY_BASE_MAX + ENERGY_MAX_STEP * Math.floor(level / ENERGY_MAX_STEP_LEVELS)
  return ENERGY_SOFT_CAP + ENERGY_MAX_STEP_AFTER_CAP * Math.floor((level - SOFT_CAP_LEVEL) / ENERGY_MAX_STEP_LEVELS)
}

/** Gives the bar the room of the farm's Nível; call after any farm XP, since a level gained grows it. */
export function fitEnergyBar(state: EnergyState, level: number, now: EpochMs): void {
  const max = maxEnergyForLevel(level)
  if (max === state.max) return
  settleEnergy(state, now)
  state.max = max
  // A smaller bar (an old save above the soft cap) clamps what it holds.
  state.current = Math.min(state.current, max)
}

export function energyPerMinute(state: EnergyState): number {
  return state.sleep
    ? ENERGY_REGEN_ASLEEP_PER_MINUTE * (BED_SLEEP_MULTIPLIERS[state.sleep.bedTier] ?? 1)
    : ENERGY_REGEN_AWAKE_PER_MINUTE
}
function regenPerMs(state: EnergyState): number {
  return energyPerMinute(state) / MINUTE_MS
}

/** Energy at `now`, derived from the stored value and the time since (no timers). Fractional; show it floored. */
export function energyAt(state: EnergyState, now: EpochMs): number {
  if (state.current >= state.max) return state.current
  const elapsed = Math.max(0, now - state.updatedAt)
  return Math.min(state.max, state.current + elapsed * regenPerMs(state))
}

/** Brings the stored energy up to `now`; call before changing the rate (sleeping) or the bar (spending). */
export function settleEnergy(state: EnergyState, now: EpochMs): void {
  state.current = energyAt(state, now)
  state.updatedAt = Math.max(state.updatedAt, now)
}

export function hasEnergy(state: EnergyState, cost: number, now: EpochMs): boolean {
  return energyAt(state, now) >= cost
}

/** Spends energy if there is enough; returns whether it did. */
export function spendEnergy(state: EnergyState, cost: number, now: EpochMs): boolean {
  if (!hasEnergy(state, cost, now)) return false
  settleEnergy(state, now)
  state.current -= cost
  return true
}

/** Time until the bar holds `amount`, at the current rate (for "energia em 3 min"). */
export function msUntilEnergy(state: EnergyState, amount: number, now: EpochMs): number {
  const missing = Math.min(amount, state.max) - energyAt(state, now)
  return missing <= 0 ? 0 : Math.ceil(missing / regenPerMs(state))
}
