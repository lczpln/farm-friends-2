import { vec2 } from '@ff2/shared'
import { expect, it } from 'vitest'
import { MOVE } from '../constants/edit'
import { buttonsAt } from './buttonsAt'

const SCREEN = { width: 360, height: 640 }
const RADIUS = 26
const box = (left: number, top: number, width = 32, height = 16) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
})

it('keeps the buttons under the piece, whole on the screen, and off the place it came from', () => {
  const under = vec2(180, 300)
  const row = under.y + RADIUS + MOVE.gapPx
  expect(buttonsAt(under, undefined, SCREEN, RADIUS)).toEqual({ middle: 180, row, aside: 0 })
  // It came from right above, from the far side of the screen: nothing to clear.
  for (const from of [box(164, 284), box(0, 310)]) expect(buttonsAt(under, from, SCREEN, RADIUS).aside).toBe(0)
  // It came from under the check: the buttons end up right past it.
  const from = box(200, 320)
  const { aside } = buttonsAt(under, from, SCREEN, RADIUS)
  expect(row + aside - RADIUS).toBe(from.bottom + MOVE.gapPx)
  // With no room for that they stay whole on the screen.
  const low = buttonsAt(vec2(10, 620), box(20, 590), SCREEN, RADIUS)
  expect(low.row + low.aside + RADIUS).toBeLessThanOrEqual(SCREEN.height)
  expect(low.middle - 2 * RADIUS).toBeGreaterThanOrEqual(0)
})
