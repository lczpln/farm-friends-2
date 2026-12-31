import { describe, expect, it } from 'vitest'
import { roomFocus, roomWidth } from './roomView'

const BEDROOM = { width: 6, depth: 6 }
const WITH_KITCHEN = { width: 10, depth: 6 }

describe('the view in a room', () => {
  it('stays on the middle of a room as wide as the view, and sways a little in a wider view', () => {
    const snug = roomFocus(BEDROOM, roomWidth(BEDROOM), 1)
    expect([snug.left, snug.right]).toEqual([0, 0])
    const [near, far] = [roomFocus(BEDROOM, 460, 1), roomFocus(BEDROOM, 2000, 1)]
    expect([near.left, near.right]).toEqual([-22, 22])
    expect([far.left, far.right]).toEqual([-32, 32])
  })

  it('follows the farmer through a room wider than the view, and stops with its walls on the edges', () => {
    const view = 360
    const { left, right } = roomFocus(WITH_KITCHEN, view, 1)
    // The floor's corners on the screen: (0, 6) at the left, (10, 0) at the right, tiles to art px.
    expect(left - view / 2).toBe(-6 * 32 - 16)
    expect(right + view / 2).toBe(10 * 32 + 16)
  })
})
