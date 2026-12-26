import type { PriceBand } from '@ff2/shared'
import { PRICE_PRESSES, PRICE_STEPS } from '../constants/gateStall'
import type { PriceChoice } from '../ui/BagPanel'

/** The prices a seller may pick for one: round steps from Danilo's price to the most allowed, starting half way. */
export function stallPriceChoice({ min, max }: PriceBand): PriceChoice {
  const step = PRICE_STEPS.find((round) => round * PRICE_PRESSES <= max - min) ?? 1
  const middle = Math.round((min + max) / 2 / step) * step
  return { min, max, step, start: Math.max(min, Math.min(max, middle)) }
}
