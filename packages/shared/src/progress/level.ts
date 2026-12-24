import type { LevelProgress } from '../player/PlayerDoc'

/**
 * Farm level (Nível, levels.md): one number, no cap. Up to level 19 the XP to pass a level is the old game's L³ + 4L
 * times a scale (crops-balance.md section 4); from level 20 it follows a table of points (#144).
 */
export const LEVEL_XP_SCALE = 8

/** The old curve covers the levels below this one; the table takes over from it. */
export const TABLE_FROM_LEVEL = 20

/**
 * XP to pass the level, at the table's points; levels between two points are interpolated geometrically and rounded
 * to 100 (levels.md section 5). Points 26 to 33 sit a little under the first proposal so no step rises more than
 * MAX_SPAN_STEP_SHARE (Lucas, 2026-12-16).
 */
export const LEVEL_SPAN_POINTS: ReadonlyArray<readonly [level: number, span: number]> = [
  [20, 9_900],
  [22, 11_000],
  [24, 13_000],
  [26, 18_700],
  [28, 26_800],
  [30, 38_500],
  [33, 66_400],
  [36, 74_000],
  [40, 80_000],
  [45, 92_000],
  [50, 100_000],
  [60, 130_000],
]

/** Past the last point every level asks this much more than the one before. */
export const SPAN_STEP_AFTER_TABLE = 3_000

/** No level asks more than this share over the previous one, from level 19 up. */
export const MAX_SPAN_STEP_SHARE = 0.2

const SPAN_ROUNDING = 100

/** XP needed inside `level` to reach the next one. */
export function levelSpan(level: number): number {
  if (level < TABLE_FROM_LEVEL) return oldCurveTotal(level + 1) - oldCurveTotal(level)
  const [lastLevel, lastSpan] = LEVEL_SPAN_POINTS[LEVEL_SPAN_POINTS.length - 1]!
  if (level >= lastLevel) return lastSpan + (level - lastLevel) * SPAN_STEP_AFTER_TABLE
  const upper = LEVEL_SPAN_POINTS.findIndex(([pointLevel]) => pointLevel >= level)
  const [toLevel, toSpan] = LEVEL_SPAN_POINTS[upper]!
  if (toLevel === level) return toSpan
  const [fromLevel, fromSpan] = LEVEL_SPAN_POINTS[upper - 1]!
  const along = (level - fromLevel) / (toLevel - fromLevel)
  return Math.round((fromSpan * (toSpan / fromSpan) ** along) / SPAN_ROUNDING) * SPAN_ROUNDING
}

/** Total XP from level 1 to reach `level`. */
export function totalXpToReach(level: number): number {
  if (level <= 1) return 0
  let total = oldCurveTotal(Math.min(level, TABLE_FROM_LEVEL))
  for (let passed = TABLE_FROM_LEVEL; passed < level; passed++) total += levelSpan(passed)
  return total
}

function oldCurveTotal(level: number): number {
  if (level <= 1) return 0
  return LEVEL_XP_SCALE * (level ** 3 + 4 * level)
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
