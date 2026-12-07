import { describe, expect, it } from 'vitest'
import { brazilClock, brazilDay } from './brazilTime'

describe('Brazil time (fixed UTC-3)', () => {
  it('reads the wall clock three hours behind UTC', () => {
    expect(brazilClock(Date.UTC(2026, 11, 6, 15, 42))).toMatchObject({ hour: 12, minute: 42 })
  })

  it('turns the day at Brazil midnight, not UTC midnight', () => {
    const lateEvening = Date.UTC(2026, 11, 7, 2, 59) // 23:59 on the 6th in Brazil
    const midnight = Date.UTC(2026, 11, 7, 3, 0)
    expect(brazilDay(midnight) - brazilDay(lateEvening)).toBe(1)
    expect(brazilClock(lateEvening)).toMatchObject({ hour: 23, minute: 59 })
    expect(brazilClock(midnight)).toMatchObject({ hour: 0, minute: 0, day: brazilDay(midnight) })
  })

  it('handles instants before 1970 without negative hours', () => {
    expect(brazilClock(-1)).toMatchObject({ hour: 20, minute: 59 })
  })
})
