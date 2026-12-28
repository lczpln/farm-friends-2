import { vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { BUBBLE_ARC_RADIUS, BUBBLE_LIST } from '../constants/interaction'
import { arcAnchor, lastPlaceOn, layoutBubbles, layoutList, wheelSeat } from './bubbleLayout'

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
  const arc = (count: number) =>
    layoutBubbles(
      vec2(0, 0),
      count,
      Array.from({ length: count }, () => vec2()),
    )

  it('rides a bubble from under the last place to its own and away past the first', () => {
    const [first, second] = arc(6)
    expect(wheelSeat(6, 1, 1, 5)).toEqual({ dx: 0, dy: 0, scale: 1 })
    const { dx, dy, scale } = wheelSeat(6, 1, 0, 5)
    expect(Math.abs(second!.x + dx - first!.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(second!.y + dy - first!.y)).toBeLessThanOrEqual(1)
    expect(scale).toBe(1)
    expect(wheelSeat(6, 1, 5, 5).scale).toBe(0)
    expect(wheelSeat(6, 1, 8, 5).scale).toBe(0)
    expect(wheelSeat(6, 1, -1, 5).scale).toBe(0)
  })

  it('starts the last bubble of a shorter page where the one before stood', () => {
    const [, button] = arc(2)
    const from = lastPlaceOn(2, 6)
    const { dx, dy } = wheelSeat(2, 1, from, from)
    expect(Math.abs(button!.x + dx - arc(6)[5]!.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(button!.y + dy - arc(6)[5]!.y)).toBeLessThanOrEqual(1)
    expect(lastPlaceOn(6, 6)).toBe(5)
  })

  it('knows how far the screen pushed an arc', () => {
    const pushed = arc(6).map(({ x, y }) => vec2(x - 30, y - 12))
    const { x, y } = arcAnchor(pushed, 6)
    expect(Math.round(x)).toBe(-30)
    expect(Math.round(y)).toBe(-12)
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
