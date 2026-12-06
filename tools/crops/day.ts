/** The player's day shared by the minute-by-minute simulations (energy-sim.ts, economy-sim.ts). */
import { type CropRow, WATER_FACTOR } from './ladder'

/** [start, end) minutes of the day the player is in the game. */
export type Session = readonly [start: number, end: number]

export const MINUTES_PER_DAY = 1440
export const MINUTES_PER_HOUR = 60
export const START_MONEY = 50
export const ENERGY_START_MAX = 100
export const ENERGY_MAX_PER_5_LEVELS = 10 // max energy grows with level (design 6g); proposed +10 every 5 levels
const LEVELS_PER_ENERGY_STEP = 5
export const ACTIONS_PER_MINUTE = 20 // a person can tap/drag about this many plot actions in a minute
/** Days ahead searched for the player's return. */
const LOOKAHEAD_DAYS = 4

const CASUAL_VISIT_MINUTES = 10
/** Awake and playing from 7:00 to 23:00. */
export const ALL_DAY: readonly Session[] = [[7 * 60, 23 * 60]]
/** Four visits of 10 minutes. */
export const CASUAL: readonly Session[] = [7 * 60 + 30, 12 * 60 + 30, 19 * 60, 22 * 60 + 30].map(
  (t) => [t, t + CASUAL_VISIT_MINUTES] as const,
)

export function maxEnergy(level: number): number {
  return ENERGY_START_MAX + ENERGY_MAX_PER_5_LEVELS * Math.floor(level / LEVELS_PER_ENERGY_STEP)
}

export function isAwake(sessions: readonly Session[], tod: number): boolean {
  return sessions.some(([a, b]) => a <= tod && tod < b)
}

/** Waterings a crop needs over its growth when one watering lasts `wetHours` (times its water factor). */
export function wateringsNeeded(crop: CropRow, wetHours: number): number {
  return Math.max(1, Math.ceil(crop.minutes / MINUTES_PER_HOUR / (wetHours * WATER_FACTOR[crop.water])))
}

/** Minutes from `tod` until the first awake minute at or after a crop planted now is ready. */
export function waitUntilBack(sessions: readonly Session[], tod: number, grow: number): number {
  const ready = tod + grow
  const ordered = [...sessions].sort((x, y) => x[0] - y[0] || x[1] - y[1])
  for (let d = 0; d < LOOKAHEAD_DAYS; d++) {
    for (const [a, b] of ordered) {
      const t = d * MINUTES_PER_DAY + a
      if (t + (b - a) > ready) return Math.max(ready, t) - tod
    }
  }
  return grow
}
