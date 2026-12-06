import { HOUR_MS } from '../constants/time'
import { WATER_NEED, type CropSheet, type WaterNeed } from '../items/types'
import type { CropState, EpochMs, FarmTile } from '../player/PlayerDoc'

/**
 * Crop growth in real time (decided 2026-12-06): a crop grows only while its plot is wet; a dry plot pauses it and
 * never kills it. Growth is derived from timestamps, never from timers.
 */

/**
 * How long one full watering keeps a plot wet before weather exists: the balance's typical case (18 h). The
 * weather simulation will replace it with drying from the plot's weather cell and soil (design 6a, 6-36 h).
 */
export const WATERING_LASTS_MS = 18 * HOUR_MS
/** Thirsty crops dry their plot faster, hardy ones slower (crops-balance.md). */
export const WATERING_LASTS_FACTOR: Readonly<Record<WaterNeed, number>> = {
  [WATER_NEED.low]: 1.3,
  [WATER_NEED.medium]: 1,
  [WATER_NEED.high]: 0.7,
}
/** A plot can be watered again once less than this share of a full watering is left. */
export const REWATER_BELOW_SHARE = 0.5

/**
 * Growth speed hook: seasons, biome fit and weather will multiply growth here (1 = normal). Not implemented yet:
 * seasons are still being designed (thread "Brainstorm de estações e culturas").
 */
export type GrowthSpeed = (crop: CropSheet, now: EpochMs) => number
export const NORMAL_GROWTH: GrowthSpeed = () => 1

/** How long one watering lasts on a plot growing this crop (an empty plot counts as medium). */
export function wateringLastsMs(crop: CropSheet | undefined): number {
  return WATERING_LASTS_MS * WATERING_LASTS_FACTOR[crop?.water ?? WATER_NEED.medium]
}

export function isTileWet(tile: FarmTile, now: EpochMs): boolean {
  return tile.wetUntil > now
}

/**
 * Wet growth of a crop at `now`, without changing it: the wet part of [checkedAt, now] times the speed. A speed
 * that changes over time counts at its value now; actions settle growth often, so the error stays small.
 */
export function grownMsAt(
  crop: CropState,
  tile: FarmTile,
  sheet: CropSheet,
  now: EpochMs,
  speed: GrowthSpeed = NORMAL_GROWTH,
): number {
  const wetEnd = Math.min(now, tile.wetUntil)
  const wetMs = Math.max(0, wetEnd - crop.checkedAt)
  return Math.min(sheet.growMs, crop.grownMs + wetMs * speed(sheet, now))
}

/** Stores the growth up to `now`; call before anything changes the plot's water. */
export function settleGrowth(tile: FarmTile, sheet: CropSheet, now: EpochMs, speed: GrowthSpeed = NORMAL_GROWTH): void {
  const crop = tile.crop
  if (!crop || now <= crop.checkedAt) return
  crop.grownMs = grownMsAt(crop, tile, sheet, now, speed)
  // A crop that ripened while wet stops counting; one still growing was dry from the water's end until now.
  if (!isRipe(crop.grownMs, sheet))
    crop.dryMs = (crop.dryMs ?? 0) + Math.max(0, now - Math.max(crop.checkedAt, tile.wetUntil))
  crop.checkedAt = now
}

export function isRipe(grownMs: number, sheet: CropSheet): boolean {
  return grownMs >= sheet.growMs
}

/** Stage index into `sheet.stages`: the last is ripe; growing time is split evenly over the others. */
export function stageIndex(grownMs: number, sheet: CropSheet): number {
  const last = sheet.stages.length - 1
  if (isRipe(grownMs, sheet)) return last
  return Math.min(last - 1, Math.floor((grownMs / sheet.growMs) * last))
}

/** Wet growing time still needed to ripen (for "pronto em 12 min" while it stays wet). */
export function msToRipe(grownMs: number, sheet: CropSheet): number {
  return Math.max(0, sheet.growMs - grownMs)
}
