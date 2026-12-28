import { SOIL_WATER, type SoilWater } from '../ground/constants'
import { cropById } from '../items/catalogue'
import type { CropSheet } from '../items/types'
import type { CropState, EpochMs, FarmTile } from '../player/PlayerDoc'
import { REWATER_SHARE, WATER_PER_CROP, WET_FLOOR_MS } from './soilConstants'

/**
 * Crop growth in real time (decided 2026-12-06): a crop grows only while its plot is wet; a dry plot pauses it and
 * never kills it. Growth is derived from timestamps, never from timers.
 */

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

// Sub-millisecond tolerance at the 40% and 0% boundaries after fractional, hourly growth.
const EPSILON = 1e-12

/**
 * Two independent limits: the weather sets the lifetime, crops draw down the reserve. Taking the lesser
 * avoids charging a long crop twice. Project unsettled growth without writing to the shared save.
 */
export function waterShareAt(tile: FarmTile, now: EpochMs, speed: GrowthSpeed = NORMAL_GROWTH): number {
  const lifetime = (tile.wetUntil - now) / WET_FLOOR_MS
  if (lifetime <= 0) return 0
  const crop = tile.crop
  const sheet = crop && now > crop.checkedAt && cropById(crop.cropId)
  const used = crop && sheet ? tallyGrowth(crop, tile, sheet, now, speed, scratchTally).used : (tile.waterUsed ?? 0)
  return Math.min(lifetime, 1 - used)
}

export function isTileWet(tile: FarmTile, now: EpochMs, speed?: GrowthSpeed): boolean {
  return soilWaterOf(tile, now, speed) !== SOIL_WATER.dry
}

function hasRootWater(tile: FarmTile, now: EpochMs, speed?: GrowthSpeed): boolean {
  // The roots keep only this plant going. Harvesting does not pass this protection on to the next seed.
  const crop = tile.crop
  const sheet = crop?.rooted && cropById(crop.cropId)
  return !!(crop && sheet && !isRipe(grownMsAt(crop, tile, sheet, now, speed), sheet))
}

export function canRewater(tile: FarmTile, now: EpochMs, speed?: GrowthSpeed): boolean {
  return waterShareAt(tile, now, speed) <= REWATER_SHARE + EPSILON
}

/** Exactly the same threshold as the watering action. */
export function soilWaterOf(tile: FarmTile, now: EpochMs, speed?: GrowthSpeed): SoilWater {
  if (!tile.tilled) return SOIL_WATER.dry
  const share = waterShareAt(tile, now, speed)
  if (share > REWATER_SHARE + EPSILON) return SOIL_WATER.wet
  return share > EPSILON || hasRootWater(tile, now, speed) ? SOIL_WATER.drying : SOIL_WATER.dry
}

interface GrowthTally {
  used: number
  grownMs: number
  /** Wet time spent growing (more than grownMs when the speed is under 1). */
  wetMs: number
  slowMs: number
}
/** Reused by grownMsAt, which the crop layer calls for every plot on each refresh. */
const scratchTally: GrowthTally = { used: 0, grownMs: 0, wetMs: 0, slowMs: 0 }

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
  const wetEnd = crop.rooted ? now : Math.min(now, tile.wetUntil)
  const dose = WATER_PER_CROP[sheet.water]
  const used = tile.waterUsed ?? 0
  const needed = dose * (1 - crop.grownMs / sheet.growMs)
  const limit = 1 - used + EPSILON >= needed ? sheet.growMs : crop.grownMs + ((1 - used) / dose) * sheet.growMs
  let from = crop.checkedAt
  while (from < wetEnd && out.grownMs < limit) {
    const to = Math.min(wetEnd, Math.max(from + 1, speed.nextChangeAfter(from)))
    const pieceSpeed = speed.speedAt(sheet, from)
    const gained = Math.min(limit - out.grownMs, (to - from) * pieceSpeed)
    out.grownMs += gained
    out.wetMs += gained / pieceSpeed
    if (pieceSpeed < SLOW_GROWTH_BELOW) out.slowMs += gained
    from = to
  }
  const total = used + dose * ((out.grownMs - crop.grownMs) / sheet.growMs)
  out.used = total >= 1 - EPSILON ? 1 : total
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
  // Unwatered time is the remainder after wet growth, whether the surface dried or the reserve ran out.
  if (!isRipe(tally.grownMs, sheet)) {
    const dry = now - crop.checkedAt - (tally.wetMs - wetMsOf(crop))
    crop.dryMs = (crop.dryMs ?? 0) + Math.max(0, dry)
  }
  tile.waterUsed = tally.used
  crop.grownMs = tally.grownMs
  crop.wetMs = tally.wetMs
  if (tally.slowMs > 0) crop.slowMs = tally.slowMs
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
  const crop = tile.crop
  if (!crop || crop.rooted) return false
  const tally = tallyGrowth(crop, tile, sheet, now, speed, scratchTally)
  return (tile.wetUntil <= now || tally.used >= 1) && !isRipe(tally.grownMs, sheet)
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
