import { describe, expect, it } from 'vitest'
import { fillSpan } from './fillSpan'

describe('framed progress with a 76 × 8 fill', () => {
  it('keeps an empty frame until progress starts, then shows two complete caps', () => {
    expect(fillSpan(76, 8, -1)).toBe(0)
    expect(fillSpan(76, 8, 0)).toBe(0)
    expect(fillSpan(76, 8, 0.001)).toBe(8)
  })

  it('snaps progress to whole pixels within the inset', () => {
    expect([0.1, 0.5, 0.9, 1, 2].map((share) => fillSpan(76, 8, share))).toEqual([8, 38, 68, 76, 76])
  })
})
