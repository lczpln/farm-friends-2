import { HOUR_MS } from '../constants/time'
import { SOIL_WATER, type SoilWater } from '../ground/constants'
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
 * Growth speed of a farm (1 = normal): the season of the farm's biome (seasons/seasonGrowth) and, from M6, its
 * weather. The speed is constant between change points, so growth is summed exactly piece by piece.
 */
export interface GrowthSpeed {
  /** Speed multiplier for this crop at an instant. */
  speedAt(sheet: CropSheet, at: EpochMs): number
  /** The next instant after `at` when the speed may change (Infinity when it never does). */
  nextChangeAfter(at: EpochMs): EpochMs
}
export const NORMAL_GROWTH: GrowthSpeed = { speedAt: () => 1, nextChangeAfter: () => Number.POSITIVE_INFINITY }

/** Growth gained below this speed counts as slow (off season); mostly slow growth caps the harvest's stars. */
export const SLOW_GROWTH_BELOW = 0.75

/** How long one watering lasts on a plot growing this crop (an empty plot counts as medium). */
export function wateringLastsMs(crop: CropSheet | undefined): number {
  return WATERING_LASTS_MS * WATERING_LASTS_FACTOR[crop?.water ?? WATER_NEED.medium]
}

export function isTileWet(tile: FarmTile, now: EpochMs): boolean {
  return tile.wetUntil > now
}

/** Whether a plot holds less than REWATER_BELOW_SHARE of a full watering, so it may be watered again. */
export function canRewater(tile: FarmTile, sheet: CropSheet | undefined, now: EpochMs): boolean {
  return tile.wetUntil - now < wateringLastsMs(sheet) * REWATER_BELOW_SHARE
}

/** How wet a plot shows: drying from the moment it may be watered again (#153), dry once its water ran out. */
export function soilWaterOf(tile: FarmTile, sheet: CropSheet | undefined, now: EpochMs): SoilWater {
  if (!tile.tilled || !isTileWet(tile, now)) return SOIL_WATER.dry
  return canRewater(tile, sheet, now) ? SOIL_WATER.drying : SOIL_WATER.wet
}

interface GrowthTally {
  grownMs: number
  /** Wet time spent growing (more than grownMs when the speed is under 1). */
  wetMs: number
  slowMs: number
}
/** Reused by grownMsAt, which the crop layer calls for every plot on each refresh. */
const scratchTally: GrowthTally = { grownMs: 0, wetMs: 0, slowMs: 0 }

/**
 * Growth of a crop from `checkedAt` to `now`, without changing it: the wet part of that time, piece by piece at the
 * speed of each piece, up to ripe. Writes into `out`.
 */
function tallyGrowth(
  crop: CropState,
  tile: FarmTile,
  sheet: CropSheet,
  now: EpochMs,
  speed: GrowthSpeed,
  out: GrowthTally,
): GrowthTally {
  out.grownMs = crop.grownMs
  out.wetMs = wetMsOf(crop)
  out.slowMs = crop.slowMs ?? 0
  const wetEnd = Math.min(now, tile.wetUntil)
  let from = crop.checkedAt
  while (from < wetEnd && out.grownMs < sheet.growMs) {
    const to = Math.min(wetEnd, Math.max(from + 1, speed.nextChangeAfter(from)))
    const pieceSpeed = speed.speedAt(sheet, from)
    const gained = Math.min(sheet.growMs - out.grownMs, (to - from) * pieceSpeed)
    out.grownMs += gained
    out.wetMs += gained / pieceSpeed
    if (pieceSpeed < SLOW_GROWTH_BELOW) out.slowMs += gained
    from = to
  }
  return out
}

/** Wet growth of a crop at `now`, without changing it. */
export function grownMsAt(
  crop: CropState,
  tile: FarmTile,
  sheet: CropSheet,
  now: EpochMs,
  speed: GrowthSpeed = NORMAL_GROWTH,
): number {
  return tallyGrowth(crop, tile, sheet, now, speed, scratchTally).grownMs
}

/** Stores the growth up to `now`; call before anything changes the plot's water. */
export function settleGrowth(tile: FarmTile, sheet: CropSheet, now: EpochMs, speed: GrowthSpeed = NORMAL_GROWTH): void {
  const crop = tile.crop
  if (!crop || now <= crop.checkedAt) return
  const tally = tallyGrowth(crop, tile, sheet, now, speed, scratchTally)
  crop.grownMs = tally.grownMs
  crop.wetMs = tally.wetMs
  if (tally.slowMs > 0) crop.slowMs = tally.slowMs
  // A crop that ripened while wet stops counting; one still growing was dry from the water's end until now.
  if (!isRipe(crop.grownMs, sheet))
    crop.dryMs = (crop.dryMs ?? 0) + Math.max(0, now - Math.max(crop.checkedAt, tile.wetUntil))
  crop.checkedAt = now
}

/** Wet time a crop has spent growing (saves from before seasons grew at speed 1: their growth). */
export function wetMsOf(crop: CropState): number {
  return crop.wetMs ?? crop.grownMs
}

export function isRipe(grownMs: number, sheet: CropSheet): boolean {
  return grownMs >= sheet.growMs
}

/**
 * The crop is thirsty: its plot is dry and it is still growing, so its growth is paused until it is watered (a ripe
 * crop waits for harvest and needs no water). What the farm shows on the plant.
 */
export function isThirsty(tile: FarmTile, sheet: CropSheet, now: EpochMs, speed: GrowthSpeed = NORMAL_GROWTH): boolean {
  if (!tile.crop || isTileWet(tile, now)) return false
  return !isRipe(grownMsAt(tile.crop, tile, sheet, now, speed), sheet)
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
