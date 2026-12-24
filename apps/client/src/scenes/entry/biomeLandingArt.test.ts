import { expect, it } from 'vitest'
import { BIOME_BURST } from '../../constants/entry'
import { burstFrom } from './biomeLandingArt'

const CARD = { x: 180, y: 190, width: 312, height: 216 }
const insideCard = ({ x, y }: { x: number; y: number }) =>
  Math.abs(x - CARD.x) < CARD.width / 2 && Math.abs(y - CARD.y) < CARD.height / 2

it.each([0, 0.5, 0.999])(
  'leaves come out from behind the card, over the top and both sides, never down (%s)',
  (roll) => {
    const flights = burstFrom(CARD, () => roll)
    expect(flights).toHaveLength(BIOME_BURST.count)
    for (const { from, to } of flights) {
      expect(insideCard(from)).toBe(true)
      expect(insideCard(to)).toBe(false)
      // The name, the note, "Começar" and Tio Cedinho's box are all under the card.
      expect(to.y).toBeLessThan(from.y)
    }
    expect(flights.some(({ to }) => to.x < CARD.x - CARD.width / 2)).toBe(true)
    expect(flights.some(({ to }) => to.x > CARD.x + CARD.width / 2)).toBe(true)
    expect(flights.some(({ to }) => to.y < CARD.y - CARD.height / 2)).toBe(true)
  },
)
