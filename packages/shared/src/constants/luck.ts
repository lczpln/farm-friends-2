/**
 * The good luck powder (#359, Lucas 2026-12-29): a visiting friend throws it, for free, on a plant that is still
 * growing, and the plant comes out of the ground with stars whatever its owner's Nível and care.
 */
export const LUCK = {
  /** Throws one friend has per Brasília day on each farm. */
  perFriendFarmDay: 3,
  /** Plants of one farm that take it per Brasília day, from everyone together. */
  perFarmDay: 15,
  /** The least stars a plant with it is harvested with. */
  minStars: 1,
} as const
