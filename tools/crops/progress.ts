/** Player progress rules shared by the simulations: plots per level and the level curve. */
export const MAX_LEVEL = 60
/** Multiplies the old game's XP curve: ×8 with rested XP (Lucas, 2026-12-06; packages/shared progress/level.ts). */
export const LEVEL_SCALE = 8
const MINUTES_PER_HOUR = 60
const START_PLOTS = 4
const LEVELS_PER_PLOT = 2
const MAX_PLOTS = 20

/** Plots grow as the player clears land (design 4); assumed 4 at start, +1 every 2 levels, up to 20. */
export function plotsFor(level: number): number {
  return Math.min(MAX_PLOTS, START_PLOTS + Math.floor(level / LEVELS_PER_PLOT))
}

/** Total XP needed to reach a level: the old game's L^3 + 4L, times the scale. */
export function xpForLevel(level: number, scale = LEVEL_SCALE): number {
  return scale * (level ** 3 + 4 * level)
}

export function levelFromXp(xp: number, scale = LEVEL_SCALE): number {
  let level = 1
  while (level < MAX_LEVEL && xpForLevel(level + 1, scale) <= xp) level += 1
  return level
}

/** XP from one level to the next. */
export function levelSpan(level: number, scale = LEVEL_SCALE): number {
  return xpForLevel(level + 1, scale) - xpForLevel(level, scale)
}

// Rested XP (decided by Lucas 2026-12-06, as packages/shared progress/level.ts plays it): time away from the game
// fills a pool, 4 % of the current level's span per hour, up to one span; while it lasts, harvest XP counts double.
export const RESTED_SHARE_PER_HOUR = 0.04
export const RESTED_CAP_SPANS = 1
/** Gaps shorter than this between two sightings are play, not time away. */
export const AWAY_AFTER_MINUTES = 10

/** The rested XP pool of one simulated player, filled by the time between two sightings. */
export class RestedPool {
  xp = 0
  private seenAt: number | undefined

  constructor(readonly scale = LEVEL_SCALE) {}

  /** The player is in the game at `minute`; a long gap since the last sighting fills the pool. */
  see(minute: number, level: number): void {
    const away = this.seenAt === undefined ? 0 : minute - this.seenAt
    if (away >= AWAY_AFTER_MINUTES) {
      const span = levelSpan(level, this.scale)
      const filled = this.xp + (away / MINUTES_PER_HOUR) * RESTED_SHARE_PER_HOUR * span
      this.xp = Math.min(RESTED_CAP_SPANS * span, Math.floor(filled))
    }
    this.seenAt = minute
  }

  /** A harvest's XP with its rested bonus taken from the pool. */
  harvest(amount: number): number {
    const bonus = Math.min(this.xp, amount)
    this.xp -= bonus
    return amount + bonus
  }
}
