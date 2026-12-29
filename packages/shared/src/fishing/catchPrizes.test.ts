import { describe, expect, it } from 'vitest'
import { RARE_ID } from '../constants/rares'
import { BREJO_SPOT, PUBLIC_SPOT, type SpotId } from './catalogue'
import { CATCH_PRIZES, drawCatchPrize } from './catchPrizes'

const ROLLS = 80 * 400
/** How many of so many even rolls bring each prize at a spot. */
function drawn(spot: SpotId) {
  const count: Record<string, number> = {}
  for (let i = 0; i < ROLLS; i++) {
    const prize = drawCatchPrize(spot, (i + 0.5) / ROLLS)
    if (prize) count[prize] = (count[prize] ?? 0) + 1
  }
  return count
}

describe('what comes with a landed fish', () => {
  it('brings the bamboo chime once in 80 in any water, and the figurehead once in 400 only where it lives', () => {
    expect(drawn('rio')).toEqual({ [RARE_ID.chime]: ROLLS / 80 })
    for (const spot of [PUBLIC_SPOT, BREJO_SPOT])
      expect(drawn(spot), spot).toEqual({ [RARE_ID.chime]: ROLLS / 80, [RARE_ID.figurehead]: ROLLS / 400 })
  })

  it('leaves most casts with only the fish, however many prizes the table has', () => {
    expect(CATCH_PRIZES.reduce((sum, { oneIn }) => sum + 1 / oneIn, 0)).toBeLessThan(0.05)
  })
})
