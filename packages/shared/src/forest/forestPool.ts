import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import type { Ground } from '../ground/Ground'
import { isTreeFrame, WILD_FRAME } from '../wilds/wildSheets'
import { grownSpots, wildNow, type WildSpots } from '../wilds/wildSpots'

/**
 * The forest pool (#319): every tree on the Morro de todos and on the farms changes the rain of every biome, through
 * the weather model's tree cover only (#300), never by a rule of its own. The pool is
 * `treesStandingOnHill + Σ over farms clamp(planted + regrown − felled, −FARM_POOL_CAP, +FARM_POOL_CAP)`.
 */

/** The most one farm adds to or takes off the pool, so no player can fill or empty the forest alone (owner 2026-12-16). */
export const FARM_POOL_CAP = 10
/** The pool that means a whole forest: the number of tree spots on the Morro de todos, untouched. */
export const FOREST_FULL_POOL = 200
/** The cover a bare hill keeps (my default, approved with the prototype "A mata e a chuva"). */
export const BARE_HILL_COVER = 0.03

/** The share of the full forest the pool is: 0 (bare) to 1 (whole), linear in between. */
export function forestShare(pool: number): number {
  return Math.min(1, Math.max(0, pool / FOREST_FULL_POOL))
}

/** The tree cover a hill cell gets at a share: `BARE_HILL_COVER` at 0, the cell's own cover `f0` at 1. */
export function hillCover(f0: number, share: number): number {
  return BARE_HILL_COVER + (f0 - BARE_HILL_COVER) * share
}

/** What one farm adds to the pool (negative: it took trees off), capped. */
export function cappedFarmBalance(balance: number): number {
  return Math.min(FARM_POOL_CAP, Math.max(-FARM_POOL_CAP, balance))
}

/** The whole pool from the hill's standing trees and every farm's balance. */
export function forestPool(hillStanding: number, farmBalances: Iterable<number>): number {
  let pool = hillStanding
  for (const balance of farmBalances) pool += cappedFarmBalance(balance)
  return pool
}

/** A planted seed counts as a tree from the day it is planted (its hole, sprout and sapling). */
const PLANTED_TREE_FRAMES: ReadonlySet<string> = new Set([
  WILD_FRAME.seedHole,
  WILD_FRAME.seedSprout,
  WILD_FRAME.seedSapling,
  WILD_FRAME.pineSapling,
])

function standsAsTree(frame: string | null): boolean {
  return frame !== null && (isTreeFrame(frame) || PLANTED_TREE_FRAMES.has(frame))
}

/** The trees the farm's map starts with (a stump and a felled tree are not among them). */
export function startingTrees(spots: WildSpots): number {
  let count = 0
  for (const spot of spots.all()) if (isTreeFrame(spot.frame)) count++
  return count
}

/** The trees standing on a farm at `now`: the map's, the planted ones and the stumps that grew back. */
export function standingTrees(doc: PlayerDoc, ground: Ground, spots: WildSpots, now: EpochMs): number {
  let count = 0
  for (const spot of spots.all()) if (standsAsTree(wildNow(doc, ground, spot, now).stage)) count++
  for (const spot of grownSpots(doc, now)) if (standsAsTree(spot.frame)) count++
  return count
}

/**
 * Planted + regrown − felled on one farm, uncapped: the trees standing now less the ones the map started with. A farm
 * that clears its starting trees is below zero; a felled tree that grows back from its stump is back at zero.
 */
export function farmTreeBalance(doc: PlayerDoc, ground: Ground, spots: WildSpots, now: EpochMs): number {
  return standingTrees(doc, ground, spots, now) - startingTrees(spots)
}
