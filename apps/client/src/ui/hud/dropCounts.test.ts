import { describe, expect, it } from 'vitest'
import { dropCounts } from './dropCounts'

describe('dropCounts (#401 r1)', () => {
  it('shows one drop per charge up to 10, then shares the charges among 10 drops', () => {
    expect(dropCounts(7, 10)).toEqual({ shown: 10, full: 7 })
    expect(dropCounts(37, 80)).toEqual({ shown: 10, full: 5 })
    expect(dropCounts(1, 40)).toEqual({ shown: 10, full: 1 })
    expect(dropCounts(0, 20)).toEqual({ shown: 10, full: 0 })
  })
})
