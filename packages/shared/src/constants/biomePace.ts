import type { Biome } from '../account/biomes'
import { DAY_MS } from './time'

/**
 * What each kind of farm has more of (#361): the pace at which its wild things come back. Caps, yields, tools and the
 * seeds the player plants are the same everywhere, so the biome drawn (at random, for good) leans the farm, never
 * holds it back.
 */
export interface BiomePace {
  /** New rocks on free grass in a week, on average. */
  rocksPerWeek: number
  /** New weeds on free grass in a day, on average. */
  weedsPerDay: number
  /** A stump left in the ground is its tree again after this long. */
  stumpRegrowMs: StumpRegrow
}

/** A big tree gives about three times the wood, so its stump takes longer than a small one's (Lucas 2026-12-27). */
export interface StumpRegrow {
  small: number
  big: number
}

/** What a farm keeps where its biome says nothing else, and the Morro's trees for everyone. */
export const COMMON_PACE: BiomePace = {
  rocksPerWeek: 5,
  weedsPerDay: 3,
  stumpRegrowMs: { small: 4 * DAY_MS, big: 6 * DAY_MS },
}

export const BIOME_PACE: Readonly<Record<Biome, BiomePace>> = {
  campo: { ...COMMON_PACE, weedsPerDay: 5 },
  serra: { ...COMMON_PACE, rocksPerWeek: 8 },
  mata: { ...COMMON_PACE, stumpRegrowMs: { small: 3 * DAY_MS, big: 5 * DAY_MS } },
  /** The river farm keeps the common pace: it alone fishes at home from the first day. */
  rio: COMMON_PACE,
}
