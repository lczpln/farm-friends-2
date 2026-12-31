/** What Danilo pays for a decoration (Lucas 2026-12-31). */
export const DECORATION_SALE = {
  /** Of the réis it cost, as Ana's rods: well under the shops' best discount, so nobody buys to resell. */
  shareOfPrice: 0.5,
  /** What was won or found cost no réis: a small price, so a prize stays a prize and never an income. */
  notBought: 1_000,
} as const
