/** The best seeds for what a player wants: the answer of the calculator under "Qual semente plantar?". */
import { CROP_ROLE, FULL_SPEED, SEASON_STAR_CAP, SLOW_GROWTH_BELOW, seasonSpeed, type Biome } from '@ff2/shared'
import type { CropCard } from './crops'

/** A crop as it grows on one kind of farm in one month. */
export interface CropInClimate extends CropCard {
  growsSlower: boolean
  /** The most stars this climate lets it have, when it holds them back. */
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

/** What a harvest without stars and the best one it can have bring together: a seed the climate robs of a star must not pass for the richest. */
export const bothEnds = ({ profits }: CropCard): number => profits[0]! + profits.at(-1)!

/**
 * What one harvest brings towards each goal, and what settles a tie. Never XP by the hour: the two-minute radish would
 * win it at every Nível, for who harvests without a stop. How often the player comes back is `backInMs`.
 */
const WORTH: Record<SeedGoal, (crop: CropCard) => readonly [first: number, tie: number]> = {
  reis: (crop) => [bothEnds(crop), crop.xp],
  xp: (crop) => [crop.xp, bothEnds(crop)],
  balance: (crop) => [bothEnds(crop), crop.xp],
}

/**
 * The crops with the usual climate of a kind of farm in a month (1-12): off season one takes longer and may lose its third
 * star, as in the game. The game follows the week's real weather, which the wiki can't know, and the same table without it.
 */
export function inClimate(cards: readonly CropCard[], biome: Biome, month: number): CropInClimate[] {
  return cards.map((crop) => {
    const speed = seasonSpeed(crop.climate, biome, month)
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
      const [first, tie] = worth(a)
      const [otherFirst, otherTie] = worth(b)
      return otherFirst - first || otherTie - tie
    })
}
