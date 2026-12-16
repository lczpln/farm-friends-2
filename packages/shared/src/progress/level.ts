import { HOUR_MS, MINUTE_MS } from '../constants/time'
import type { EpochMs, LevelProgress } from '../player/PlayerDoc'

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

/** How far into its level the farm is, 0..1 (the HUD's XP ring). */
export function levelShare(progress: Pick<LevelProgress, 'level' | 'xp'>): number {
  return Math.min(1, Math.max(0, progress.xp / levelSpan(progress.level)))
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

/**
 * Rested XP (crops-balance.md section 6, decided by Lucas 2026-12-06): time away from the game fills a pool, 4 % of
 * the current level's span per hour, up to one span; while it lasts, harvest XP counts double.
 */
export const RESTED_SHARE_PER_HOUR = 0.04
export const RESTED_CAP_SPANS = 1
/** Gaps shorter than this between two sightings are play, not time away. */
export const AWAY_AFTER_MS = 10 * MINUTE_MS

/** Records that the player is here now; a long gap since the last sighting fills the rested pool. */
export function seePlayer(progress: LevelProgress, now: EpochMs): void {
  const away = progress.seenAt === undefined ? 0 : now - progress.seenAt
  if (away >= AWAY_AFTER_MS) {
    const span = levelSpan(progress.level)
    const filled = progress.restedXp + (away / HOUR_MS) * RESTED_SHARE_PER_HOUR * span
    progress.restedXp = Math.min(RESTED_CAP_SPANS * span, Math.floor(filled))
  }
  progress.seenAt = Math.max(now, progress.seenAt ?? now)
}

/** Records when the owner's last seat left the farm room so away time starts from departure (#142). */
export function markPlayerLeft(progress: LevelProgress, now: EpochMs): void {
  progress.seenAt = Math.max(now, progress.seenAt ?? now)
}

/** Adds a harvest's XP, doubled while the rested pool lasts. Returns how many levels were gained. */
export function addHarvestXp(progress: LevelProgress, amount: number): number {
  const bonus = Math.min(progress.restedXp, Math.max(0, amount))
  progress.restedXp -= bonus
  return addFarmXp(progress, amount + bonus)
}
