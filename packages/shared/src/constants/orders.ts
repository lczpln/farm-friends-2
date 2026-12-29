/**
 * The village's order board (#194, Lucas 2026-12-14; docs/design/village.md "Procura-se"): every Brasília day from
 * 05:00 each player finds 3 orders on the `mural` (Lucas 2026-12-29), each from another villager and for one item they can produce at their
 * Nível. Delivered at any hour; unmet ones just vanish at 05:00.
 */
export const ORDERS = {
  /** Orders a day, each from another of the villagers who can ask for something the player can get. */
  perDay: 3,
  /** An order pays this many times the shipping box's price of what it asks for (plain quality). */
  payFactor: 1.5,
  /** The day's orders together pay at most this share of a day's income at the player's Nível (DAY). */
  dayIncomeShare: 0.25,
  /**
   * XP a delivered order gives, as a share of the XP the player's Nível asks (Lucas 2026-12-26: a small edge for who
   * delivers every day). By the economy sim a casual player who fills every board is about one Nível ahead on day 30.
   */
  xpLevelShare: 0.02,
  /** The board turns at this Brasília hour, with the village bell. */
  dayStartHour: 5,
  /**
   * Most units one order asks for (variety, not volume): crops by harvests of that crop (its units each), fish and
   * materials by count.
   */
  maxHarvests: 2,
  maxFish: 3,
  /** Leave trophy catches off daily boards: require at least one bite in ten on average with the equipped rod. */
  minBiteShare: 0.1,
  maxMaterials: 20,
  /** Grass comes one to a weed and about three weeds grow a day; a Mata farm has three mushrooms every two days. */
  maxGrass: 4,
  maxMushrooms: 2,
  /** The Brejo's finds come one at a time, two days apart. */
  maxBrejoFinds: 1,
  /** Most units of each ore Dona Cida asks (Lucas 2026-12-27): about what one good day in the mine gives. */
  maxOre: { copper: 10, silver: 8, gold: 2 },
  /** How often Dona Cida asks for ore instead of stone or wood, from a player who can dig it. */
  oreShare: 0.5,
  /** She asks an ore only once a floor the player reached holds it in at least this share of its rocks. */
  minRockShare: 0.1,
  /**
   * An NPC picks among the items whose order would pay at least this share of their best-paying one, so a Nível 20
   * player is not asked for 8 beans when tomatoes fit the day's share.
   */
  minShareOfBest: 0.5,
  /**
   * Orders for wood, stone, ore or fish also give one rare seed (#196, owner 2026-12-15): wanted without speeding up
   * the réis curve. Rare = one the crate draws as a seed of the day (unlocked above its basic ones).
   */
  extraSeedQty: 1,
} as const
