import { describe, expect, it } from 'vitest'
import { WATER_MIRROR } from '../../constants/water'
import { mirrorAreaOf, mirrorPieces, type StandingPiece } from './mirrorPieces'
import { MIRRORED, MIRRORED_STEP, TILE_PX, WATER_MAP, waterMapOf, type WaterMap } from './waterMap'

const SIDE = 40
const BANK_DROP = WATER_MIRROR.bankDropPx * 2
const newWater = (): WaterMap => waterMapOf(0, 0, SIDE, SIDE, new Uint8Array(SIDE * SIDE).fill(TILE_PX.water))
const everywhere = { x: 0, y: 0, width: SIDE, height: SIDE }
const kindAt = (map: WaterMap, x: number, y: number) =>
  map.data[(y * SIDE + x) * WATER_MAP.bytes + WATER_MAP.mirrored]! / MIRRORED_STEP

const { nothing, leaves, wood, stone } = MIRRORED
/** Two columns: leaves over a trunk on the left, nothing over stone on the right. */
const drawing = { width: 2, height: 2, kinds: Uint8Array.from([leaves, nothing, wood, stone]) }
const piece = (over: Partial<StandingPiece> = {}): StandingPiece => ({
  drawing,
  left: 10,
  top: 8,
  flipX: false,
  footAt: () => 2,
  dropPx: BANK_DROP,
  footY: 10,
  ...over,
})
/** The first row of a mirror under a foot at y 10. */
const FIRST = 10 + BANK_DROP

describe('mirrorPieces', () => {
  it('turns a piece over at its foot: what touches the ground comes first', () => {
    const map = newWater()
    mirrorPieces(map, [piece()], everywhere)
    expect([kindAt(map, 10, FIRST), kindAt(map, 10, FIRST + 1)]).toEqual([wood, leaves])
    expect([kindAt(map, 11, FIRST), kindAt(map, 11, FIRST + 1)]).toEqual([stone, nothing])
  })

  it('swaps the sides of a piece laid the other way round', () => {
    const map = newWater()
    mirrorPieces(map, [piece({ flipX: true })], everywhere)
    expect([kindAt(map, 10, FIRST), kindAt(map, 11, FIRST)]).toEqual([stone, wood])
  })

  it('starts each column where that column meets the ground, as a slanted fence does', () => {
    const map = newWater()
    mirrorPieces(map, [piece({ footAt: (column) => 2 - column })], everywhere)
    expect(kindAt(map, 10, FIRST)).toBe(wood)
    // Its foot is a row higher, so its own bottom row lies under the ground and the empty one above it is mirrored.
    expect(kindAt(map, 11, FIRST - 1)).toBe(nothing)
  })

  it('starts right at the foot of what stands in the water, as a reed does', () => {
    const map = newWater()
    mirrorPieces(map, [piece({ dropPx: 0 })], everywhere)
    expect([kindAt(map, 10, 10), kindAt(map, 10, 11)]).toEqual([wood, leaves])
  })

  it('lets the nearest piece cover the ones behind', () => {
    const map = newWater()
    const wall = { width: 2, height: 2, kinds: new Uint8Array(4).fill(stone) }
    mirrorPieces(map, [piece({ drawing: wall, footY: 11 }), piece()], everywhere)
    expect(kindAt(map, 10, FIRST)).toBe(stone)
  })

  it('wipes and lays again only the area that changed', () => {
    const map = newWater()
    const [here, there] = [piece(), piece({ left: 30 })]
    mirrorPieces(map, [here, there], everywhere)
    mirrorPieces(map, [], mirrorAreaOf(here))
    expect(kindAt(map, 10, FIRST)).toBe(nothing)
    expect(kindAt(map, 30, FIRST)).toBe(wood)
  })

  it('keeps inside the water when a piece stands half out of it', () => {
    const map = newWater()
    expect(() =>
      mirrorPieces(map, [piece({ left: -1 }), piece({ left: SIDE - 1, top: SIDE - 3 })], {
        x: -9,
        y: -9,
        width: 99,
        height: 99,
      }),
    ).not.toThrow()
    expect(kindAt(map, 0, FIRST)).toBe(stone)
  })
})
