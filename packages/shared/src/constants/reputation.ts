/**
 * Reputation (#646): one bar from Malandro (-100) to Gente Boa (+100). Its bounds and start are in constants/player.ts.
 * Points and perks were settled by Lucas on 2026-12-22; ordinary farm work, trade and donations never move it.
 */
export const REPUTATION_POINTS = {
  /** Once per different friend per Brasília day, however many gifts or units. */
  gift: 1,
  /**
   * Every tree on the shared Morro, with no daily cap; trees on one's own farm count nothing. Pulling the stump is what
   * ends a tree, so it costs again, whoever felled it, and a seed gives back what both take (Lucas 2026-12-27).
   */
  forestPlanted: 2,
  forestFelled: -1,
  forestStumpPulled: -1,
  /** Per plot, nest or animal, once the thief leaves with it. */
  theft: -3,
  /** The day's first good luck powder on a friend's plant (#359); the others that day give nothing. */
  luck: 3,
  buildHelp: 2,
  villageOrder: 2,
} as const

/** What a full bar gives (at +100 or -100); every point on that side gives its share of it. */
export const REPUTATION_PERKS = {
  /** Gente Boa: off every shop good; never off the forge, recipes, repairs, buildings or the garden (Lucas 2026-12-23). */
  shopDiscount: 0.1,
  /** Gente Boa: share added to a village order's pay. */
  orderBonus: 0.1,
  /** Malandro: added to Tia Lurdinha's share of Danilo's price (0.5 becomes 0.65). */
  stallRatio: 0.15,
  /** Malandro: the theft bar's time, shortened in steps of `theftStepMs`. */
  theftFastestMs: 1_000,
  theftStepMs: 100,
} as const

/** The titles (Lucas 2026-12-23): Neutro short of `side` points from zero, a side's name from it, its top title from `top`. */
export const REPUTATION_TITLE = { side: 10, top: 90 } as const

/**
 * Points lost toward zero at each Brasília midnight, by how far from zero the bar is; between two rows the loss grows
 * in a straight line, so more points never leave a player behind one who had fewer.
 */
export const REPUTATION_DRIFT: readonly { from: number; points: number }[] = [
  { from: 30, points: 2 },
  { from: 70, points: 5 },
  { from: 100, points: 10 },
]
