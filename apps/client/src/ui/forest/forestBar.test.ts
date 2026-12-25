import { describe, expect, it } from 'vitest'
import { forestBarOf } from './forestBar'

describe('forest sign bar', () => {
  it('fills a segment per 20 trees, capped at the full forest', () => {
    expect(forestBarOf(148)).toEqual({ segments: 10, filled: 7.4, dry: false })
    expect(forestBarOf(260).filled).toBe(10)
    expect(forestBarOf(-5).filled).toBe(0)
  })
  it('turns dry below half', () => {
    expect(forestBarOf(99).dry).toBe(true)
    expect(forestBarOf(100).dry).toBe(false)
  })
})
