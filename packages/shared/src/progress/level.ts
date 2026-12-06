import type { LevelProgress } from '../player/PlayerDoc'

/**
 * Farm level (Nível, levels.md): one number, no cap. Total XP to reach level L is the old game's L³ + 4L times a
 * scale (crops-balance.md section 4).
 */
export const LEVEL_XP_SCALE = 8

/** Total XP from level 1 to reach `level`. */
export function totalXpToReach(level: number): number {
  if (level <= 1) return 0
  return LEVEL_XP_SCALE * (level ** 3 + 4 * level)
}

/** XP needed inside `level` to reach the next one. */
export function levelSpan(level: number): number {
  return totalXpToReach(level + 1) - totalXpToReach(level)
}

/** Adds farm XP, crossing as many levels as it fills. Returns how many levels were gained. */
export function addFarmXp(progress: LevelProgress, amount: number): number {
  if (amount <= 0) return 0
  progress.xp += amount
  let gained = 0
  for (let span = levelSpan(progress.level); progress.xp >= span; span = levelSpan(progress.level)) {
    progress.xp -= span
    progress.level += 1
    gained += 1
  }
  return gained
}
