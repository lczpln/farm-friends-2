import { describe, expect, it } from 'vitest'
import { stallPriceChoice } from './stallPrice'

describe('stallPriceChoice', () => {
  it('starts half way up the band, in round steps a few presses cross', () => {
    expect(stallPriceChoice({ min: 420, max: 840 })).toEqual({ min: 420, max: 840, step: 25, start: 625 })
  })

  it('moves by one real in a narrow band, and never starts out of it', () => {
    expect(stallPriceChoice({ min: 3, max: 6 })).toEqual({ min: 3, max: 6, step: 1, start: 5 })
    expect(stallPriceChoice({ min: 7, max: 7 }).start).toBe(7)
  })
})
