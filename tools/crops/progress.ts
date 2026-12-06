/** Player progress rules shared by the simulations: plots per level and the level curve. */
export const MAX_LEVEL = 60
/** Multiplies the old game's XP curve (decided ×4, 2026-12-06; economy_sim uses ×8 with rested XP). */
export const LEVEL_SCALE = 4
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
