import { vec2 } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { BUBBLE_ARC_RADIUS, BUBBLE_BADGE, BUBBLE_RADIUS } from '../constants/interaction'
import { layoutBubbles, layoutRow } from './bubbleLayout'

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

describe('layoutRow', () => {
  it('keeps a badge clear of the next bubble (#649)', () => {
    const [first, second] = layoutRow(vec2(0, 0), 2, [vec2(), vec2()])
    const badgeReach = BUBBLE_BADGE.offset + BUBBLE_BADGE.height / 2
    expect(second!.x - first!.x).toBeGreaterThan(badgeReach + BUBBLE_RADIUS)
    expect(first!.y).toBe(second!.y)
  })
})
