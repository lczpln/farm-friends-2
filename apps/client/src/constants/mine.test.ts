import { MINE_FLOORS } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { mineLightOfFloor } from './mine'

/** The light's value: its brightest channel. */
const value = (colour: number) => Math.max((colour >> 16) & 0xff, (colour >> 8) & 0xff, colour & 0xff)

describe('mine light (Lucas 2026-12-17: no day and night underground)', () => {
  const floors = Array.from({ length: MINE_FLOORS }, (_, i) => i + 1)

  it('keeps the torches lit on every floor', () => {
    for (const floor of floors) expect(mineLightOfFloor(floor).lights).toBe(1)
  })

  it('lets a little daylight reach only the first floor, and gets no lighter going down', () => {
    expect(value(mineLightOfFloor(1).colour)).toBeGreaterThan(value(mineLightOfFloor(2).colour))
    for (const floor of floors.slice(1)) {
      expect(value(mineLightOfFloor(floor).colour)).toBeLessThanOrEqual(value(mineLightOfFloor(floor - 1).colour))
    }
  })
})
