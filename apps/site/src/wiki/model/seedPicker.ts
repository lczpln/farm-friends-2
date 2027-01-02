/** The best seeds for what a player wants: the answer of the calculator under "Qual semente plantar?". */
import { CROP_ROLE, FULL_SPEED, SEASON_STAR_CAP, SLOW_GROWTH_BELOW, climateSpeed, starOdds } from '@ff2/shared'
import type { CropCard } from './crops'

/** A crop as it grows at one temperature. */
export interface CropInClimate extends CropCard {
  growsSlower: boolean
  /** The most stars this temperature lets it have, when it holds them back. */
  maxStars?: number
}

export type SeedGoal = 'reis' | 'xp' | 'balance'

export interface SeedWish {
  level: number
  goal: SeedGoal
  /** When the player comes back to harvest; undefined when any time will do. */
  backInMs?: number
}

const isBalanced = ({ role }: CropCard): boolean => role === CROP_ROLE.steady || role === CROP_ROLE.fast

/** The plot is kept wet all the time, as the calculator's note says. */
const FULL_CARE = 1

/**
 * What a harvest leaves in the long run for a player of this Nível: the further above the crop's own, the more often it
 * comes with stars (Lucas 2027-01-02), and a crop the weather robs of its third star brings less.
 */
export function usualProfit(crop: CropCard | CropInClimate, level: number): number {
  const maxStars = 'maxStars' in crop ? crop.maxStars : undefined
  const odds = starOdds({ care: FULL_CARE, levelsAbove: level - crop.level, maxStars })
  return odds.reduce((sum, chance, stars) => sum + chance * crop.profits[stars]!, 0)
}

/**
 * What one harvest brings towards each goal, and what settles a tie. Never XP by the hour: the two-minute radish would
 * win it at every Nível, for who harvests without a stop. How often the player comes back is `backInMs`.
 */
const WORTH: Record<SeedGoal, (crop: CropCard, level: number) => readonly [first: number, tie: number]> = {
  reis: (crop, level) => [usualProfit(crop, level), crop.xp],
  xp: (crop, level) => [crop.xp, usualProfit(crop, level)],
  balance: (crop, level) => [usualProfit(crop, level), crop.xp],
}

/** The crops as they grow for as long as it stays at this temperature (°C) and dry: out of its range one takes longer and may lose its third star. */
export function inClimate(cards: readonly CropCard[], degrees: number): CropInClimate[] {
  return cards.map((crop) => {
    const speed = climateSpeed(crop.climate, degrees, false)
    const maxStars = speed < SLOW_GROWTH_BELOW ? SEASON_STAR_CAP : undefined
    const upToMost = (byStars: number[]): number[] =>
      byStars.slice(0, maxStars === undefined ? undefined : maxStars + 1)
    return {
      ...crop,
      growMs: crop.growMs / speed,
      harvestValues: upToMost(crop.harvestValues),
      profits: upToMost(crop.profits),
      profitsPerHour: upToMost(crop.profitsPerHour).map((profit) => profit * speed),
      growsSlower: speed < FULL_SPEED,
      maxStars,
    }
  })
}

/** The seeds the player can plant and find ripe as they come back, best first. */
export function bestSeeds<Crop extends CropCard>(
  cards: readonly Crop[],
  { level, goal, backInMs = Infinity }: SeedWish,
): Crop[] {
  const worth = WORTH[goal]
  return cards
    .filter((crop) => crop.level <= level && crop.growMs <= backInMs && (goal !== 'balance' || isBalanced(crop)))
    .sort((a, b) => {
      const [first, tie] = worth(a, level)
      const [otherFirst, otherTie] = worth(b, level)
      return otherFirst - first || otherTie - tie
    })
}
