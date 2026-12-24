import { TILE_HALF_HEIGHT, TILE_HEIGHT, TILE_WIDTH, tileToWorld, vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import {
  hiddenCells,
  isWaterAt,
  mapWater,
  NO_BANK,
  TILE_PX,
  WATER_MAP,
  waterMapOf,
  type TiledGround,
  type WaterMap,
} from './waterMap'

const TILE = { water: 1, bank: 2, grass: 3 }
const TILE_OF: Record<string, number> = { W: TILE.water, b: TILE.bank }
/** A cell's diamond, all of one kind. */
const tileOf = (kind: number) =>
  Uint8Array.from({ length: TILE_WIDTH * TILE_HEIGHT }, (_, i) => {
    const y = Math.floor(i / TILE_WIDTH)
    const half = 2 * (y < TILE_HALF_HEIGHT ? y + 1 : TILE_HEIGHT - y)
    return Math.abs((i % TILE_WIDTH) + 0.5 - TILE_WIDTH / 2) < half ? kind : TILE_PX.outside
  })
const water = tileOf(TILE_PX.water)
/** A tile with a bank is drawn by the water's sheet too, so it has a mask of its own. */
const bank = tileOf(TILE_PX.land)
const maskOf = (tile: number) => (tile === TILE.water ? water : tile === TILE.bank ? bank : undefined)

/** `W` is water and `b` its bank. */
function groundOf(...rows: string[]): TiledGround {
  return { width: rows[0]!.length, height: rows.length, tileAt: (u, v) => TILE_OF[rows[v]![u]!] ?? TILE.grass }
}

function byteAt(map: WaterMap, u: number, v: number, byte: number): number {
  const { x, y } = tileToWorld(u, v, vec2())
  return map.data[(Math.round(y - map.y) * map.width + Math.round(x - map.x)) * WATER_MAP.bytes + byte]!
}

describe('mapWater', () => {
  const pond = mapWater(groundOf('bbbbb.', 'bWWWb.', 'bWWWb.', 'bWWWb.', 'bbbbb.'), maskOf)!

  it('makes nothing for a map without water', () => {
    expect(mapWater(groundOf('...', '...'), maskOf)).toBeUndefined()
  })

  it('tells water from land at a world point, past its own edges too', () => {
    const at = (u: number, v: number) => {
      const { x, y } = tileToWorld(u, v, vec2())
      return isWaterAt(pond, x, y)
    }
    expect(at(2.5, 2.5)).toBe(true)
    expect(at(0.5, 2.5)).toBe(false)
    expect(at(-9, 40)).toBe(false)
  })

  it('counts the shore farther the deeper in the water, and the same way from every bank', () => {
    const shore = (u: number, v: number) => byteAt(pond, u, v, WATER_MAP.shore)
    expect(shore(2.5, 2.5)).toBeGreaterThan(shore(1.5, 2.5))
    expect(Math.abs(shore(1.5, 2.5) - shore(2.5, 1.5))).toBeLessThanOrEqual(2)
    expect(shore(0.5, 0.5)).toBe(0)
  })

  it('counts how far up the bank is, so what stands there knows where its mirror falls', () => {
    const { y } = tileToWorld(2.5, 2.5, vec2())
    const { y: bankY } = tileToWorld(1, 1, vec2())
    expect(byteAt(pond, 2.5, 2.5, WATER_MAP.bankAbove)).toBeCloseTo(y - bankY, -1)
  })

  it("has no shore at the map's edge: the water goes on past it", () => {
    const flood = mapWater(groundOf('WW', 'WW'), maskOf)!
    expect(byteAt(flood, 1, 1, WATER_MAP.shore)).toBe(255)
    expect(byteAt(flood, 1, 1, WATER_MAP.bankAbove)).toBe(NO_BANK)
  })
})

describe('waterMapOf', () => {
  it('reads a drawn bowl whose px are already told apart', () => {
    const { land, water } = TILE_PX
    const bowl = waterMapOf(0, 0, 3, 3, Uint8Array.from([land, land, land, land, water, land, land, land, land]))
    expect(isWaterAt(bowl, 1, 1)).toBe(true)
    expect(isWaterAt(bowl, 0, 1)).toBe(false)
  })
})

describe('hiddenCells', () => {
  it('leaves out neither a cell with a bank in it nor one at the edge of the map, whose tile closes a seam', () => {
    expect(hiddenCells(groundOf('.WWW.', '.bWW.', '.WWWW', '.bbb.'), maskOf)).toEqual([
      { u: 2, v: 1 },
      { u: 3, v: 1 },
      { u: 1, v: 2 },
      { u: 2, v: 2 },
      { u: 3, v: 2 },
    ])
  })
})
