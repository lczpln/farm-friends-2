import { describe, expect, it } from 'vitest'
import { forestBarOf } from './forestBar'

describe('forest sign bar', () => {
  it('fills a segment per 20 trees, capped at the full forest', () => {
    expect(forestBarOf(148, false)).toEqual({ segments: 10, filled: 7.4, dry: false })
    expect(forestBarOf(260, false).filled).toBe(10)
    expect(forestBarOf(-5, false).filled).toBe(0)
  })
  it('turns dry below half, and shows full while nobody touched the forest', () => {
    expect(forestBarOf(99, false).dry).toBe(true)
    expect(forestBarOf(100, false).dry).toBe(false)
    expect(forestBarOf(40, true)).toEqual({ segments: 10, filled: 10, dry: false })
  })
})
