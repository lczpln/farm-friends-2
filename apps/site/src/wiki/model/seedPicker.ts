/** The best seeds for what a player wants: the answer of the calculator under "Qual semente plantar?". */
import { CROP_ROLE } from '@ff2/shared'
import type { CropCard } from './crops'

export type SeedGoal = 'reis' | 'xp' | 'balance'

export interface SeedWish {
  level: number
  goal: SeedGoal
  /** When the player comes back to harvest; undefined when any time will do. */
  backInMs?: number
}

const isBalanced = ({ role }: CropCard): boolean => role === CROP_ROLE.steady || role === CROP_ROLE.fast

/**
 * What one harvest brings towards each goal, and what settles a tie. Never XP by the hour: the two-minute radish would
 * win it at every Nível, for who harvests without a stop. How often the player comes back is `backInMs`.
 */
const WORTH: Record<SeedGoal, (crop: CropCard) => readonly [first: number, tie: number]> = {
  reis: (crop) => [crop.profits[0]!, crop.xp],
  xp: (crop) => [crop.xp, crop.profits[0]!],
  balance: (crop) => [crop.profits[0]!, crop.xp],
}

/** The seeds the player can plant and find ripe as they come back, best first. */
export function bestSeeds(cards: readonly CropCard[], { level, goal, backInMs = Infinity }: SeedWish): CropCard[] {
  const worth = WORTH[goal]
  return cards
    .filter((crop) => crop.level <= level && crop.growMs <= backInMs && (goal !== 'balance' || isBalanced(crop)))
    .sort((a, b) => {
      const [first, tie] = worth(a)
      const [otherFirst, otherTie] = worth(b)
      return otherFirst - first || otherTie - tie
    })
}
