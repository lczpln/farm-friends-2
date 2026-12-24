import { expect, it } from 'vitest'
import { BIOME_BURST, BURST_LEAF } from '../../constants/entry'
import { burstFrom, drawLeaf, leafCell } from './biomeLandingArt'

const CARD = { x: 180, y: 190, width: 312, height: 216 }
const insideCard = ({ x, y }: { x: number; y: number }) =>
  Math.abs(x - CARD.x) < CARD.width / 2 && Math.abs(y - CARD.y) < CARD.height / 2

it.each([0, 0.5, 0.999])(
  'leaves come out from behind the card, over the top and both sides, never down (%s)',
  (roll) => {
    const flights = burstFrom(CARD, () => roll)
    expect(flights).toHaveLength(BIOME_BURST.count)
    for (const { from, to, fall } of flights) {
      expect(insideCard(from)).toBe(true)
      expect(insideCard(to)).toBe(false)
      // The name, the note, "Começar" and Tio Cedinho's box are all under the card.
      expect(to.y + fall).toBeLessThan(CARD.y + CARD.height / 2)
    }
    expect(flights.some(({ to }) => to.x < CARD.x - CARD.width / 2)).toBe(true)
    expect(flights.some(({ to }) => to.x > CARD.x + CARD.width / 2)).toBe(true)
    const heights = flights.map(({ to }) => to.y).filter((y) => y < CARD.y - CARD.height / 2)
    expect(new Set(heights).size).toBe(heights.length)
  },
)

it.each(BURST_LEAF.lengths)('a leaf of %s px fits its cell in every pose of its tumble', (length) => {
  const cell = leafCell(length)
  for (let frame = 0; frame < BURST_LEAF.frames; frame++) {
    const drawn = drawLeaf(length, frame).flatMap((tone, i) =>
      tone > 0 ? [{ x: i % cell, y: Math.floor(i / cell) }] : [],
    )
    expect(drawn.length).toBeGreaterThan(length)
    for (const { x, y } of drawn) expect(Math.min(x, y, cell - 1 - x, cell - 1 - y)).toBeGreaterThan(0)
  }
})
