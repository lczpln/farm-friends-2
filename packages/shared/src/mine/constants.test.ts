import { describe, expect, it } from 'vitest'
import {
  bandOfFloor,
  MINE_BANDS,
  MINE_FLOORS,
  MINE_FLOORS_PER_BAND,
  MINE_ORES,
  MINE_ORE,
  MINE_ROCKS_PER_FLOOR,
  hitsToBreak,
  MINE_ROCK_SIZE,
  oreOdds,
  pickaxeForOre,
} from './constants'

const floors = Array.from({ length: MINE_FLOORS }, (_, index) => index + 1)

describe("A Lavra's numbers", () => {
  it('has 30 floors in 6 bands of 5 and 10 rocks per floor', () => {
    expect(MINE_FLOORS).toBe(30)
    expect(MINE_BANDS).toBe(6)
    expect(bandOfFloor(1)).toBe(0)
    expect(bandOfFloor(MINE_FLOORS_PER_BAND)).toBe(0)
    expect(bandOfFloor(6)).toBe(1)
    expect(bandOfFloor(15)).toBe(2)
    expect(bandOfFloor(30)).toBe(5)
    expect(MINE_ROCKS_PER_FLOOR).toBe(10)
  })

  it('adds the ore odds up to 100 % on every floor, with no negative share', () => {
    for (const floor of floors) {
      const odds = oreOdds(floor)
      expect(MINE_ORES.reduce((sum, ore) => sum + odds[ore], 0)).toBeCloseTo(100, 9)
      for (const ore of MINE_ORES) expect(odds[ore]).toBeGreaterThanOrEqual(0)
    }
  })

  it('opens each ore at its floor: silver 4, gold 9, amethyst 16, topaz 21, diamond 26, copper everywhere', () => {
    for (const floor of floors) {
      const odds = oreOdds(floor)
      expect(odds[MINE_ORE.copper]).toBeGreaterThan(0)
      expect(odds[MINE_ORE.silver] > 0).toBe(floor >= 4)
      expect(odds[MINE_ORE.gold] > 0).toBe(floor >= 9)
      expect(odds[MINE_ORE.amethyst] > 0).toBe(floor >= 16)
      expect(odds[MINE_ORE.topaz] > 0).toBe(floor >= 21)
      expect(odds[MINE_ORE.diamond] > 0).toBe(floor >= 26)
    }
  })

  it('gives the approved odds at the formula’s corners', () => {
    expect(oreOdds(1)).toMatchObject({ copper: 20, silver: 0, gold: 0 })
    expect(oreOdds(7).copper).toBe(35)
    expect(oreOdds(15).copper).toBe(27)
    expect(oreOdds(4).silver).toBe(3)
    expect(oreOdds(5).silver).toBe(6)
    expect(oreOdds(15).silver).toBeCloseTo(25, 9)
    expect(oreOdds(9).gold).toBe(2)
    expect(oreOdds(15).gold).toBeCloseTo(12.02, 9)
    expect(oreOdds(16)).toMatchObject({ copper: 26, silver: 25, gold: 10, amethyst: 3, topaz: 0, diamond: 0 })
    expect(oreOdds(21).topaz).toBe(2)
    expect(oreOdds(26).diamond).toBe(1)
    expect(oreOdds(30)).toMatchObject({ copper: 18, silver: 25, gold: 5, amethyst: 7, topaz: 5, diamond: 2 })
  })

  it('takes more hits the harder the ore and fewer with a better pickaxe, a big rock always 2 more (Lucas 2026-12-26)', () => {
    /** By pickaxe: ferro, bronze, prata, ouro; only the ones that break the ore. */
    const small: Record<(typeof MINE_ORES)[number], [tier: number, hits: number][]> = {
      stone: [
        [0, 2],
        [1, 1],
        [2, 1],
        [3, 1],
        [4, 1],
      ],
      copper: [
        [0, 3],
        [1, 2],
        [2, 1],
        [3, 1],
        [4, 1],
      ],
      silver: [
        [1, 4],
        [2, 3],
        [3, 2],
        [4, 1],
      ],
      gold: [
        [2, 5],
        [3, 4],
        [4, 3],
      ],
      amethyst: [
        [2, 6],
        [3, 5],
        [4, 4],
      ],
      topaz: [
        [3, 7],
        [4, 6],
      ],
      diamond: [
        [3, 12],
        [4, 11],
      ],
    }
    for (const ore of MINE_ORES) {
      for (const [tier, hits] of small[ore]) {
        expect(hitsToBreak({ ore, size: MINE_ROCK_SIZE.small }, tier), `${ore} ${tier}`).toBe(hits)
        expect(hitsToBreak({ ore, size: MINE_ROCK_SIZE.big }, tier), `big ${ore} ${tier}`).toBe(hits + 2)
      }
    }
  })

  it('asks for the iron pickaxe on stone and copper, bronze on silver, prata on gold and amethyst, ouro on topaz and diamond (#182)', () => {
    expect(pickaxeForOre(MINE_ORE.stone)).toEqual({ tier: 0, level: 0 })
    expect(pickaxeForOre(MINE_ORE.copper)).toEqual({ tier: 0, level: 0 })
    expect(pickaxeForOre(MINE_ORE.silver)).toEqual({ tier: 1, level: 10 })
    expect(pickaxeForOre(MINE_ORE.gold)).toEqual({ tier: 2, level: 22 })
    expect(pickaxeForOre(MINE_ORE.amethyst)).toEqual({ tier: 2, level: 22 })
    expect(pickaxeForOre(MINE_ORE.topaz)).toEqual({ tier: 3, level: 41 })
    expect(pickaxeForOre(MINE_ORE.diamond)).toEqual({ tier: 3, level: 41 })
  })
})
