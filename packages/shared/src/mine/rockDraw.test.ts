import { describe, expect, it } from 'vitest'
import type { MapZone } from '../maps/GameMap'
import {
  MINE_BIG_ROCK_SHARE,
  MINE_FLOORS,
  MINE_ORE,
  MINE_ORES,
  MINE_ROCK_SIZE,
  MINE_ROCKS_PER_FLOOR,
  oreOdds,
  type MineOre,
} from './constants'
import { MINE_ZONE } from './mineMaps'
import { drawMineRocks, MINE_ROCK_SPACING, mineRockCells, oreOfRoll } from './rockDraw'

/** A rock zone over whole cells [u0, u1) x [v0, v1). */
const zone = (u0: number, v0: number, u1: number, v1: number, kind: string = MINE_ZONE.rocks): MapZone => ({
  name: `${kind}-${u0}`,
  kind,
  area: [
    { x: u0, y: v0 },
    { x: u1, y: v0 },
    { x: u1, y: v1 },
    { x: u0, y: v1 },
  ],
})

/** The rock zones of the first band's map (tools/make-mine-map.ts), and a stair zone that must stay out. */
const ZONES = [
  zone(7, 6, 12, 12),
  zone(13, 7, 17, 11),
  zone(4, 8, 6, 13),
  zone(14, 20, 20, 23),
  zone(7, 17, 11, 19, MINE_ZONE.stair),
]
const CELLS = mineRockCells({ zones: ZONES })
const DAY = 20_440

/** A count of rocks by ore, all at zero. */
const noRocks = () => Object.fromEntries(MINE_ORES.map((ore) => [ore, 0])) as Record<MineOre, number>

describe("the day's mine rocks (#181)", () => {
  it('reads the cells of the rock zones only', () => {
    expect(CELLS).toHaveLength(30 + 16 + 10 + 18)
    expect(CELLS.some((cell) => cell.v >= 17 && cell.v < 19 && cell.u >= 7 && cell.u < 11)).toBe(false)
  })

  it('draws the same rocks for a floor and day everywhere, and others on another day or floor', () => {
    const rocks = drawMineRocks(5, DAY, CELLS)
    expect(drawMineRocks(5, DAY, CELLS)).toEqual(rocks)
    expect(drawMineRocks(5, DAY + 1, CELLS)).not.toEqual(rocks)
    expect(drawMineRocks(6, DAY, CELLS)).not.toEqual(rocks)
  })

  it('puts every floor rock on its own zone cell, apart from the others', () => {
    for (let floor = 1; floor <= MINE_FLOORS; floor++) {
      const rocks = drawMineRocks(floor, DAY, CELLS)
      expect(rocks).toHaveLength(MINE_ROCKS_PER_FLOOR)
      expect(rocks.map((rock) => rock.id)).toEqual(Array.from({ length: MINE_ROCKS_PER_FLOOR }, (_, i) => i + 1))
      for (const rock of rocks) {
        expect(CELLS).toContainEqual({ u: rock.x - 0.5, v: rock.y - 0.5 })
        for (const other of rocks) {
          if (other === rock) continue
          const big = rock.size === MINE_ROCK_SIZE.big || other.size === MINE_ROCK_SIZE.big
          const room = big ? MINE_ROCK_SPACING.big : MINE_ROCK_SPACING.small
          expect(Math.hypot(rock.x - other.x, rock.y - other.y)).toBeGreaterThanOrEqual(room)
        }
      }
    }
  })

  it('draws ores by the floor odds with fixed dice', () => {
    expect(oreOfRoll(1, 0)).toBe(MINE_ORE.copper)
    expect(oreOfRoll(1, 0.19)).toBe(MINE_ORE.copper)
    expect(oreOfRoll(1, 0.21)).toBe(MINE_ORE.stone)
    // Floor 15: copper 27, silver 25, gold 12.02, stone the rest.
    expect(oreOfRoll(15, 0.3)).toBe(MINE_ORE.silver)
    expect(oreOfRoll(15, 0.6)).toBe(MINE_ORE.gold)
    expect(oreOfRoll(15, 0.99)).toBe(MINE_ORE.stone)
  })

  it('follows the odds table over many days: no silver or gold on the first floors, every ore and gem on the last', () => {
    const DAYS = 600
    for (const floor of [1, 9, 15, MINE_FLOORS]) {
      const counts = noRocks()
      for (let day = DAY; day < DAY + DAYS; day++)
        for (const rock of drawMineRocks(floor, day, CELLS)) counts[rock.ore]++
      const total = DAYS * MINE_ROCKS_PER_FLOOR
      for (const ore of MINE_ORES) expect(Math.abs((counts[ore] / total) * 100 - oreOdds(floor)[ore])).toBeLessThan(2)
    }
  })

  it('makes any ore big or small by the same chance (Lucas 2026-12-26)', () => {
    const DAYS = 600
    const big = noRocks()
    const all = noRocks()
    for (let day = DAY; day < DAY + DAYS; day++) {
      for (const rock of drawMineRocks(MINE_FLOORS, day, CELLS)) {
        all[rock.ore]++
        if (rock.size === MINE_ROCK_SIZE.big) big[rock.ore]++
      }
    }
    for (const ore of MINE_ORES) expect(Math.abs(big[ore] / all[ore] - MINE_BIG_ROCK_SHARE)).toBeLessThan(0.1)
  })
})
