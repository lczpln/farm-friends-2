/**
 * The chapel's donation box (#174, docs/design/economy-balance.md "Village donations"): a money sink that works at
 * night, and the family's shared goals that restore the village (#176).
 */

/** The three amounts the box takes, in réis (one button each). */
export const DONATION_AMOUNTS = [100, 1_000, 10_000] as const
export type DonationAmount = (typeof DONATION_AMOUNTS)[number]

/** The village's restorations, in order: each asks this many réis more once the one before is done (#176). */
export const VILLAGE_GOALS = [
  { id: 'capela', reis: 25_000 },
  { id: 'torre', reis: 50_000 },
  { id: 'coreto', reis: 100_000 },
] as const
export type VillageGoalId = (typeof VILLAGE_GOALS)[number]['id']
