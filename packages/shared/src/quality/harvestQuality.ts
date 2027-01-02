/**
 * Harvest quality (Lucas, 2026-12-06): stars come from care, the farm Nível and luck. Numbers approved by Lucas
 * (card, 2026-12-06): care = the share of the crop's growing time its plot stayed wet; the Nível counts above the crop's
 * unlock level; luck is a roll, and `luckBonus` is the hook for items and dishes that raise it later.
 */

/** Chance of at least one star with perfect care at the crop's unlock level. */
export const STAR_CHANCE_BASE = 0.2
/** Each Nível above the crop's unlock adds this to the star chance, up to the cap. */
export const STAR_CHANCE_PER_LEVEL = 0.02
export const STAR_CHANCE_LEVEL_CAP = 0.2
/** Below this care no stars at all; three stars only from this care up. */
export const MIN_CARE_FOR_STARS = 0.5
export const MIN_CARE_FOR_THREE_STARS = 0.9
/** Of the starred harvests: share with three stars, then with two (the rest have one). */
export const THREE_STAR_SHARE = 0.1
export const TWO_STAR_SHARE = 0.25

export interface QualityInputs {
  /** Share of growing time the plot stayed wet, 0-1. */
  care: number
  /** Farm Nível minus the crop's unlock level. */
  levelsAbove: number
  /** Extra star chance from items or dishes (0 for now). */
  luckBonus?: number
  /** Most stars this harvest may get (the season cap), none when missing. */
  maxStars?: number
}

/** A crop that did most of its growing off season is capped at this many stars (crop-seasons.md, Lucas 2026-12-07). */
export const SEASON_STAR_CAP = 2
/** "Most": the share of its growth a crop must have made off season for the cap. */
export const SLOW_SHARE_FOR_STAR_CAP = 0.5

/** The season's star cap for a crop with `slowMs` of its `grownMs` made off season, or undefined for none. */
export function seasonStarCap(slowMs: number, grownMs: number): number | undefined {
  return grownMs > 0 && slowMs > grownMs * SLOW_SHARE_FOR_STAR_CAP ? SEASON_STAR_CAP : undefined
}

/** The chance of at least one star. */
export function starChance({ care, levelsAbove, luckBonus = 0 }: QualityInputs): number {
  if (care < MIN_CARE_FOR_STARS) return 0
  const level = Math.min(STAR_CHANCE_LEVEL_CAP, Math.max(0, levelsAbove) * STAR_CHANCE_PER_LEVEL)
  return Math.min(1, (STAR_CHANCE_BASE + level + luckBonus) * Math.min(1, care))
}

/** Rolls the stars (0-3) of a harvest, within its cap. */
export function rollQuality(inputs: QualityInputs, random: () => number): number {
  return Math.min(rollStars(inputs, random), inputs.maxStars ?? Number.POSITIVE_INFINITY)
}

function rollStars(inputs: QualityInputs, random: () => number): number {
  const chance = starChance(inputs)
  const roll = random()
  if (roll >= chance) return 0
  const tier = roll / chance
  if (tier < THREE_STAR_SHARE && inputs.care >= MIN_CARE_FOR_THREE_STARS) return 3
  if (tier < THREE_STAR_SHARE + TWO_STAR_SHARE) return 2
  return 1
}

/** How often a harvest comes with none, one, two and three stars: what `rollQuality` gives in the long run. */
export function starOdds(inputs: QualityInputs): number[] {
  const chance = starChance(inputs)
  const three = inputs.care >= MIN_CARE_FOR_THREE_STARS ? THREE_STAR_SHARE : 0
  const two = THREE_STAR_SHARE + TWO_STAR_SHARE - three
  const odds = [1 - chance, chance * (1 - two - three), chance * two, chance * three]
  const most = inputs.maxStars ?? odds.length - 1
  const held = odds.slice(most + 1).reduce((sum, share) => sum + share, 0)
  return odds.slice(0, most + 1).map((share, stars) => (stars === most ? share + held : share))
}

/** Care from wet and dry growing time (a crop never left dry has care 1). */
export function careOf(wetMs: number, dryMs: number): number {
  const total = wetMs + dryMs
  return total <= 0 ? 1 : wetMs / total
}
