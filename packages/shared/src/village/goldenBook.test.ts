import { describe, expect, it } from 'vitest'
import {
  readGoldenBook,
  goldenBookOrder,
  goldenTierOf,
  goldenTierStart,
  writeGoldenBook,
  type GoldenBookEntry,
} from './goldenBook'

describe("the chapel's Golden Book", () => {
  it('opens each tier at 5.000 x 1,6^n rounded to 500, the design table', () => {
    expect([1, 2, 3, 4, 7, 10, 13, 16].map(goldenTierStart)).toEqual([
      5_000, 8_000, 13_000, 20_500, 84_000, 343_500, 1_407_500, 5_764_500,
    ])
  })

  it("reads a player's tier from their own total", () => {
    expect(goldenTierOf(0)).toBeNull()
    expect(goldenTierOf(4_999)).toBeNull()
    expect(goldenTierOf(5_000)).toBe(1)
    expect(goldenTierOf(7_999)).toBe(1)
    expect(goldenTierOf(8_000)).toBe(2)
    expect(goldenTierOf(343_500)).toBe(10)
  })

  it('writes a line once a tier is reached and raises it, never twice for the same tier', () => {
    const book: GoldenBookEntry[] = []
    expect(writeGoldenBook(book, { playerId: 'a', name: 'Ana', donated: 4_000 })).toBeNull()
    expect(writeGoldenBook(book, { playerId: 'a', name: 'Ana', donated: 5_000 })).toBe(1)
    expect(writeGoldenBook(book, { playerId: 'a', name: 'Ana', donated: 6_000 })).toBeNull()
    // A gift can jump tiers: the line shows the highest reached.
    expect(writeGoldenBook(book, { playerId: 'a', name: 'Ana', donated: 21_000 })).toBe(4)
    expect(book).toEqual([{ playerId: 'a', name: 'Ana', tier: 4 }])
  })

  it('reads highest tier first, then by name', () => {
    const book: GoldenBookEntry[] = [
      { playerId: 'b', name: 'Bia', tier: 2 },
      { playerId: 'c', name: 'Caio', tier: 5 },
      { playerId: 'a', name: 'Ana', tier: 2 },
    ]
    expect(goldenBookOrder(book).map((entry) => entry.name)).toEqual(['Caio', 'Ana', 'Bia'])
  })

  it("shows the first lines and the reader's own place", () => {
    const book: GoldenBookEntry[] = Array.from({ length: 10 }, (_, i) => ({
      playerId: `p${i}`,
      name: `N${i}`,
      tier: 20 - i,
    }))
    const read = readGoldenBook(book, 'p9')
    expect(read.lines).toHaveLength(6)
    expect(read.lines[0]).toEqual({ name: 'N0', tier: 20 })
    expect(read.own).toEqual({ place: 10, tier: 11 })
    expect(read.total).toBe(10)
    expect(readGoldenBook(book, 'nobody').own).toBeNull()
  })
})
