import { vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { BUBBLE_ARC_RADIUS, BUBBLE_LIST } from '../constants/interaction'
import { layoutBubbles, layoutList, wheelSeat } from './bubbleLayout'

describe('layoutBubbles', () => {
  it('puts a single bubble straight above the anchor', () => {
    expect(layoutBubbles(vec2(100, 100), 1, [vec2()])).toEqual([{ x: 100, y: 100 - BUBBLE_ARC_RADIUS }])
  })

  it('spreads several bubbles on an arc, symmetric around the top', () => {
    const [left, middle, right] = layoutBubbles(vec2(0, 0), 3, [vec2(), vec2(), vec2()])
    expect(middle).toEqual({ x: 0, y: -BUBBLE_ARC_RADIUS })
    expect(left!.x).toBe(-right!.x)
    expect(left!.y).toBe(right!.y)
    expect(left!.y).toBeGreaterThan(middle!.y)
  })
})

describe('wheelSeat', () => {
  it('rides a bubble from under the last place to its own and away past the first', () => {
    const [first, second] = layoutBubbles(
      vec2(0, 0),
      6,
      Array.from({ length: 6 }, () => vec2()),
    )
    expect(wheelSeat(6, 1, 1)).toEqual({ dx: 0, dy: 0, scale: 1 })
    const { dx, dy, scale } = wheelSeat(6, 1, 0)
    expect(Math.abs(second!.x + dx - first!.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(second!.y + dy - first!.y)).toBeLessThanOrEqual(1)
    expect(scale).toBe(1)
    expect(wheelSeat(6, 1, 5).scale).toBe(0)
    expect(wheelSeat(6, 1, 8).scale).toBe(0)
    expect(wheelSeat(6, 1, -1).scale).toBe(0)
  })
})

describe('layoutList', () => {
  it('stacks the rows over the anchor without overlap, walk at the left of the lowest (#649)', () => {
    const [walk, top, bottom] = layoutList(vec2(0, 0), 3, [vec2(), vec2(), vec2()])
    expect(bottom!.y - top!.y).toBeGreaterThanOrEqual(BUBBLE_LIST.height)
    expect(walk!.y).toBe(bottom!.y)
    expect(walk!.x).toBeLessThan(bottom!.x - BUBBLE_LIST.width / 2)
  })
})
