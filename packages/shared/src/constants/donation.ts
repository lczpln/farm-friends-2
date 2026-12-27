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
/**
 * The forecourt's street lamp, put up only as the chapel is restored (Lucas 2026-12-10): tiles from the chapel's foot,
 * left of the door, where the forecourt is darkest. The map keeps its foot closed from the start, so no ground shuts under anyone.
 */
export const CHAPEL_LAMP = { u: -2.2, v: 4.5 } as const
export type VillageGoalId = (typeof VILLAGE_GOALS)[number]['id']

/**
 * The Golden Book (#175, docs/design/economy-balance.md "Livro de Ouro"): each tier of a player's own total writes their
 * name in the chapel's book. Tier n (from `firstTier`) opens at `firstReis` x `growth`^(n - firstTier), rounded to
 * `roundTo` réis, so a player who gives 10x more is only about 5 tiers ahead. The first tier's number and the rounding
 * are the owner's pick (pending on #175: tier 1 = 5.000 rounded to 500, as the design table).
 */
export const GOLDEN_BOOK = {
  firstTier: 1,
  firstReis: 5_000,
  growth: 1.6,
  roundTo: 500,
  /** Lines the book shows when opened (the reader's own line comes below them when it is further down). */
  shownLines: 6,
} as const
