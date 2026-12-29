import { FOOTPRINT_HALF_SIZE_TILES, doorCentre, findPath, vec2, bedside, doctorAt, clinicMap } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
const map = clinicMap()

describe('Wilso’s consulting room', () => {
  it('keeps the doctor and the rescued farmer clear of the furniture', () => {
    for (const point of [bedside, doctorAt]) {
      expect(map.collision.isSquareBlocked(point.x, point.y, FOOTPRINT_HALF_SIZE_TILES)).toBe(false)
    }
    for (const piece of map.pieces.filter((part) => part.footprint.length)) {
      expect(map.collision.isBlockedAt(piece.position.x, piece.position.y)).toBe(true)
    }
  })

  it('lets the farmer reach both chairs from either end of the desk', () => {
    const chairs = map.pieces.filter(({ piece }) => piece.startsWith('clinica-cadeira'))
    expect(chairs).toHaveLength(2)
    for (const { position: seat } of chairs) {
      for (const side of [vec2(seat.x, 1.5), vec2(seat.x, 5)]) {
        expect(findPath(map.collision, bedside, side).at(-1)).toEqual(side)
      }
    }
  })

  it('lets the farmer walk from the bed or the middle of the room to the original sill', () => {
    const door = doorCentre(map.doors[0]!)
    expect(door).toEqual(vec2(2.5, 6.5))
    for (const from of [bedside, vec2(3, 4.5)]) {
      expect(findPath(map.collision, from, door).at(-1)).toEqual(door)
    }
    expect(map.collision.isBlockedAt(1.5, 6.5)).toBe(true)
    expect(map.collision.isBlockedAt(3.5, 6.5)).toBe(true)
  })
})
