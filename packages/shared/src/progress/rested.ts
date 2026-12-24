import { HOUR_MS, MINUTE_MS } from '../constants/time'
import type { EpochMs, LevelProgress, RestedJar } from '../player/PlayerDoc'
import { addFarmXp, levelSpan } from './level'

/**
 * Rested XP (crops-balance.md section 6, decided by Lucas 2026-12-06): time away from the game is worth 4 % of the
 * level's span per hour, up to one span; while that pool lasts, harvest XP counts double. The hours away wait in the
 * jar on the porch (#206), one firefly or butterfly each, and join the pool when the jar opens.
 */
export const RESTED_SHARE_PER_HOUR = 0.04
export const RESTED_CAP_SPANS = 1
/** So many hours away fill the bonus, and the jar. */
export const JAR_MAX_HOURS = RESTED_CAP_SPANS / RESTED_SHARE_PER_HOUR
/** Gaps shorter than this between two sightings are play, not time away. */
export const AWAY_AFTER_MS = 10 * MINUTE_MS
/** The jar holds at least this share of the level; less than that joins the pool at once. */
export const JAR_FROM_SHARE = 0.05

export function emptyJar(): RestedJar {
  return { hours: 0, told: false }
}

/** Records that the player is here now; a long gap since the last sighting goes into the jar. */
export function seePlayer(progress: LevelProgress, now: EpochMs): void {
  const { jar } = progress
  const away = progress.seenAt === undefined ? 0 : now - progress.seenAt
  if (away >= AWAY_AFTER_MS) {
    jar.hours = Math.min(jar.hours + away / HOUR_MS, hoursThatFit(progress))
    if (jar.hours * RESTED_SHARE_PER_HOUR < JAR_FROM_SHARE) pourJar(progress)
  }
  progress.seenAt = Math.max(now, progress.seenAt ?? now)
}

/** Marks the player as here now without counting any gap: they hold a seat in some room (farm, village, mine, a friend's). */
export function touchPlayer(progress: LevelProgress, now: EpochMs): void {
  progress.seenAt = Math.max(now, progress.seenAt ?? now)
}

/** Records when the player's last seat in any room closed, so away time (truly offline) starts from departure (#142). */
export function markPlayerLeft(progress: LevelProgress, now: EpochMs): void {
  progress.seenAt = Math.max(now, progress.seenAt ?? now)
}

/** How many fireflies or butterflies wait in the jar: one per whole hour away. */
export function jarCreatures(jar: RestedJar): number {
  return Math.floor(jar.hours)
}

/** The rested XP they bring. */
export function jarXp({ level, jar }: LevelProgress): number {
  return Math.round(jar.hours * RESTED_SHARE_PER_HOUR * levelSpan(level))
}

/** All the rested XP there is: the pool, and what still waits in the jar. */
export function restedLeft(progress: LevelProgress): number {
  return progress.restedXp + jarXp(progress)
}

/** The farmer is home: the jar empties into the pool, and the farm has told what it does. */
export function openJar(progress: LevelProgress): void {
  if (progress.jar.hours === 0) return
  pourJar(progress)
  progress.jar.told = true
}

/**
 * Adds a harvest's XP, doubled while the rested pool lasts. A jar still closed counts too, so nobody loses the bonus
 * by harvesting before it opens. Returns how many levels were gained.
 */
export function addHarvestXp(progress: LevelProgress, amount: number): number {
  pourJar(progress)
  const bonus = Math.min(progress.restedXp, Math.max(0, amount))
  progress.restedXp -= bonus
  return addFarmXp(progress, amount + bonus)
}

function pourJar(progress: LevelProgress): void {
  progress.restedXp += jarXp(progress)
  progress.jar.hours = 0
}

/** Hours away the pool still has room for. */
function hoursThatFit({ level, restedXp }: LevelProgress): number {
  return Math.max(0, RESTED_CAP_SPANS - restedXp / levelSpan(level)) / RESTED_SHARE_PER_HOUR
}
