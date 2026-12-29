import { describe, it, expect } from 'vitest'
import { TOUCH_DECORATIONS } from '@ff2/shared'
import { audibleShare, lookoutZoom, ipeFrame, DECOR_TIMING, RIDE, DECOR_AUDIO } from './decorationMotion'

describe('decoration gestures', () => {
  it('covers every interactive piece with a gesture or sound', () => {
    expect(TOUCH_DECORATIONS).toHaveLength(9)
    for (const id of TOUCH_DECORATIONS) expect(RIDE[id] ?? DECOR_AUDIO[id]).toBeDefined()
  })
  it('fades the radio from nearby to silent', () => {
    expect([0, 2, 5.5, 9, 18].map(audibleShare)).toEqual([1, 1, 0.5, 0, 0])
  })
  it('holds the view for three seconds between two one-second pans', () => {
    const { wide } = DECOR_TIMING
    expect([-1, 0, 1000, 2500, 4000, 5000, 6000].map(lookoutZoom)).toEqual([1, 1, wide, wide, wide, 1, 1])
    expect(lookoutZoom(500)).toBeCloseTo(lookoutZoom(4500))
  })
  it('shows flowers only in winter', () => {
    const middleOf = (month: number) => Date.UTC(2027, month - 1, 15)
    expect([5, 6, 7, 8, 9].map((month) => ipeFrame(middleOf(month)))).toEqual([
      'ipe-amarelo_verde',
      'ipe-amarelo_florido',
      'ipe-amarelo_florido',
      'ipe-amarelo_florido',
      'ipe-amarelo_verde',
    ])
  })
})
