/** The price of what can have stars, by the rule every sale in the game goes through. */
import { QUALITY_PRICE_MULTIPLIERS, priceAtQuality } from '@ff2/shared'

/** What a thing sells for with none, one, two and three stars. */
export const pricesByStars = (basePrice: number): number[] =>
  QUALITY_PRICE_MULTIPLIERS.map((_, stars) => priceAtQuality(basePrice, stars))
