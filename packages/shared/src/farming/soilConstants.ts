import type { Biome } from '../account/biomes'
import { HOUR_MS, MINUTE_MS } from '../constants/time'
import { WATER_NEED, type WaterNeed } from '../items/types'

/** Evaporation alone takes 24–36 hours to dry a plot. Repeated planting can exhaust it sooner. */
export const WET_FLOOR_MS = 24 * HOUR_MS
export const WET_MAX_MS = 36 * HOUR_MS
/** The drying look, the outline and the can all start here, inclusive. The spout fills every plot in its reach. */
export const REWATER_SHARE = 0.4
/** Share of a full watering used by one complete crop, regardless of speed. */
export const WATER_PER_CROP: Readonly<Record<WaterNeed, number>> = {
  [WATER_NEED.low]: 1 / 10,
  [WATER_NEED.medium]: 1 / 6,
  [WATER_NEED.high]: 1 / 4,
}

/**
 * A farm told of an hour this soon after it began was being watched: until then its crops kept the pace of the hour
 * before. The sky and the farm each look once a minute, and Danilo's round at midnight can hold the news a little more.
 */
export const HOUR_TOLD_WITHIN_MS = 5 * MINUTE_MS

/** Rain of at least this many mm in the cell's hour waters every tilled plot of the cell. */
export const RAIN_WETS_FROM_MM = 0.5
/** Dew on a night adds this much to plots that are already wet. */
export const DEW_BONUS_MS = 2 * HOUR_MS
/** The most hours one wet hour can stretch a plot's water (so a plot filled once reaches the max after a day). */
export const STRETCH_MAX_HOURS = 0.5
/** The crop's water need scales the stretch: a thirsty crop drinks the extra, a hardy one keeps it. */
export const STRETCH_BY_WATER_NEED: Readonly<Record<WaterNeed, number>> = {
  [WATER_NEED.high]: 0.5,
  [WATER_NEED.medium]: 1,
  [WATER_NEED.low]: 1.5,
}

/**
 * How fast a biome's soil gives its water up (soil texture, design 6a): the rio's clay holds it longest, the mata's
 * humus well, the serra's thin stony soil drains fast and the campo's sand fastest. Multiplies the evaporation demand.
 */
export const SOIL_DRYING: Readonly<Record<Biome, number>> = { rio: 0.75, mata: 0.85, serra: 1, campo: 1.1 }

/** The weather that makes the air thirsty: weights of the evaporation demand (they sum to 1.82, so only a hot, sunny, windy, dry hour in the campo passes 1). */
export const EVAPORATION = {
  /** Temperature counts from `coolC` (nothing) to `hotC` (all). */
  coolC: 8,
  hotC: 32,
  tempWeight: 0.65,
  /** Sun: clear sky by day only (Brasília hours `sunriseHour` to `sunsetHour`). */
  sunriseHour: 6,
  sunsetHour: 18,
  sunWeight: 0.6,
  /** Wind (cells per hour) that dries as much as it can. */
  windFull: 1.5,
  windWeight: 0.26,
  /** Dry air: the share of the air's humidity that is missing. */
  dryWeight: 0.31,
  /** Tuning knob over the whole demand, set against the weather year (soilWaterYear.test.ts). */
  scale: 1.5,
} as const
