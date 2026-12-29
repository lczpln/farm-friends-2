import { describe, it, expect } from 'vitest'
import { BREJO_CROSSING, brejoTideAt, elevation, onRiverCrossing, riverOpen, swamped } from '@ff2/shared'

const close = Date.parse('2026-12-28T15:00:00-03:00')
const tide = (seconds: number) => brejoTideAt(close - seconds * 1000)
const { near, far, count } = BREJO_CROSSING
const wet = (seconds: number, v: number) => swamped(tide(seconds), v, near, far, count)
describe('secret river crossing', () => {
  it('keeps the last partially dry cell open for retreat without extending submersion', () => {
    expect(onRiverCrossing(9.5, 9.398)).toBe(true)
    expect(wet(0, 9.398)).toBe(false)
    expect(onRiverCrossing(9.5, 10)).toBe(false)
    expect(onRiverCrossing(8.5, 9.398)).toBe(false)
  })
  it('covers the far stone first, then each foothold and never land', () => {
    expect(riverOpen(tide(68))).toBe(true)
    expect(riverOpen(tide(67.5))).toBe(false)
    expect(tide(1).canEnter).toBe(true)
    expect(wet(13, 1.5)).toBe(true)
    expect(wet(13, 8.5)).toBe(false)
    expect(wet(0, 9.8)).toBe(false)
    for (let i = 0; i < count; i++) {
      const v = near - ((near - far) / count) * (i + 0.5)
      expect(elevation(tide(620), i, count)).toBe(1)
      expect(elevation(tide(0), i, count)).toBe(0)
      for (let s = 15; s >= 0; s -= 0.25) expect(wet(s, v)).toBe(elevation(tide(s), i, count) <= 0.67)
    }
  })
  it('traps a stationary farmer, one walking in and one overtaken on the way out', () => {
    const caught = (v: (s: number) => number, rate: number) => {
      for (let s = 0; s < 10; s += 0.02) if (wet(20 - s * rate, v(s))) return true
      return false
    }
    expect(caught(() => 4.5, 3)).toBe(true)
    expect(caught((s) => 10.5 - s * 3.2, 5)).toBe(true)
    expect(caught((s) => 1.5 + s * 3.2, 9)).toBe(true)
    expect(caught((s) => 1.5 + s * 3.2, 1)).toBe(false)
    expect(caught(() => 10.5, 5)).toBe(false)
  })
})
