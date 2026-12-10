import { describe, expect, it } from 'vitest'
import { nextCallGapMs, pickCall } from './ambientCalls'

const SET = { ids: ['canto_sapo', 'canto_coruja'], minGapMs: 10_000, maxGapMs: 30_000 }

describe('ambient calls', () => {
  it('waits between the set gaps, never sooner than the shortest', () => {
    expect(nextCallGapMs(SET, 0)).toBe(10_000)
    expect(nextCallGapMs(SET, 0.5)).toBe(20_000)
    expect(nextCallGapMs(SET, 0.999)).toBeLessThan(30_000)
  })

  it('picks each call of the set, the last one included', () => {
    expect(pickCall(SET, 0)).toBe('canto_sapo')
    expect(pickCall(SET, 0.6)).toBe('canto_coruja')
    expect(pickCall(SET, 0.9999)).toBe('canto_coruja')
  })
})
