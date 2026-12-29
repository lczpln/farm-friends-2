import { expect, it } from 'vitest'
import { RIDE_PACE } from '../constants/horses'
import { ridePace } from './ridePace'

it('picks up from a slow start, holds its speed and slows down at the end', () => {
  const { from, gainMs, slowsWithinTiles, slowest } = RIDE_PACE
  expect(ridePace(0, 10)).toBe(from)
  expect(ridePace(gainMs / 2, 10)).toBeGreaterThan(from)
  expect(ridePace(gainMs, Infinity)).toBe(1)
  expect(ridePace(gainMs * 5, slowsWithinTiles / 2)).toBeLessThan(1)
  expect(ridePace(gainMs * 5, 0)).toBe(slowest)
})
