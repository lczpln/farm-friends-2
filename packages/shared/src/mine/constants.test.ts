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
  it('has 15 floors in 3 bands of 5 and 10 rocks per floor', () => {
    expect(MINE_FLOORS).toBe(15)
    expect(MINE_BANDS).toBe(3)
    expect(bandOfFloor(1)).toBe(0)
    expect(bandOfFloor(MINE_FLOORS_PER_BAND)).toBe(0)
    expect(bandOfFloor(6)).toBe(1)
    expect(bandOfFloor(15)).toBe(2)
    expect(MINE_ROCKS_PER_FLOOR).toBe(10)
  })

  it('adds the ore odds up to 100 % on every floor, with no negative share', () => {
    for (const floor of floors) {
      const odds = oreOdds(floor)
      expect(MINE_ORES.reduce((sum, ore) => sum + odds[ore], 0)).toBeCloseTo(100, 9)
      for (const ore of MINE_ORES) expect(odds[ore]).toBeGreaterThanOrEqual(0)
    }
  })

  it('opens each ore at its floor: silver from floor 4, gold from floor 9, copper everywhere', () => {
    for (const floor of floors) {
      const odds = oreOdds(floor)
      expect(odds[MINE_ORE.copper]).toBeGreaterThan(0)
      expect(odds[MINE_ORE.silver] > 0).toBe(floor >= 4)
      expect(odds[MINE_ORE.gold] > 0).toBe(floor >= 9)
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
  })

  it('has only copper and a little silver in the first band, and all ores from the second band on', () => {
    const bandHas = (band: number, ore: (typeof MINE_ORES)[number]) =>
      floors.filter((floor) => bandOfFloor(floor) === band).some((floor) => oreOdds(floor)[ore] > 0)
    expect(bandHas(0, MINE_ORE.gold)).toBe(false)
    expect(bandHas(0, MINE_ORE.silver)).toBe(true)
    for (const band of [1, 2]) for (const ore of MINE_ORES) expect(bandHas(band, ore)).toBe(true)
  })

  it('takes more hits the harder the ore and fewer with a better pickaxe, a big rock always 2 more (Lucas 2026-12-26)', () => {
    /** By pickaxe: ferro, bronze, prata, ouro; only the ones that break the ore. */
    const small: Record<(typeof MINE_ORES)[number], [tier: number, hits: number][]> = {
      stone: [
        [0, 2],
        [1, 1],
        [2, 1],
        [3, 1],
      ],
      copper: [
        [0, 3],
        [1, 2],
        [2, 1],
        [3, 1],
      ],
      silver: [
        [1, 4],
        [2, 3],
        [3, 2],
      ],
      gold: [
        [2, 5],
        [3, 4],
      ],
    }
    for (const ore of MINE_ORES) {
      for (const [tier, hits] of small[ore]) {
        expect(hitsToBreak({ ore, size: MINE_ROCK_SIZE.small }, tier), `${ore} ${tier}`).toBe(hits)
        expect(hitsToBreak({ ore, size: MINE_ROCK_SIZE.big }, tier), `big ${ore} ${tier}`).toBe(hits + 2)
      }
    }
  })

  it('asks for the iron pickaxe on stone and copper, bronze (Nível 10) on silver and prata (Nível 22) on gold (#182)', () => {
    expect(pickaxeForOre(MINE_ORE.stone)).toEqual({ tier: 0, level: 0 })
    expect(pickaxeForOre(MINE_ORE.copper)).toEqual({ tier: 0, level: 0 })
    expect(pickaxeForOre(MINE_ORE.silver)).toEqual({ tier: 1, level: 10 })
    expect(pickaxeForOre(MINE_ORE.gold)).toEqual({ tier: 2, level: 22 })
  })
})
