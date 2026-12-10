import { describe, expect, it } from 'vitest'
import { sunShadowAt } from './sunShadow'

describe('ground shadows by the sun', () => {
  it('lies short at noon, long and still crisp in the low sun, faint at night', () => {
    const noon = sunShadowAt(12 * 60)
    const morning = sunShadowAt(6 * 60 + 30)
    expect(noon.length).toBeLessThan(1)
    expect(morning.length).toBeGreaterThan(noon.length)
    // Golden hour's long shadows are its signature (critic): about as strong as noon's.
    expect(morning.strength).toBeGreaterThanOrEqual(1)
    expect(sunShadowAt(23 * 60).strength).toBeLessThan(morning.strength)
  })

  it('turns one way in the morning and the other in the evening, never past the painted side', () => {
    expect(sunShadowAt(8 * 60).turn).toBeLessThan(0)
    expect(sunShadowAt(16 * 60).turn).toBeGreaterThan(0)
    for (let minute = 0; minute < 24 * 60; minute += 30)
      expect(Math.abs(sunShadowAt(minute).turn)).toBeLessThanOrEqual(8)
  })

  it('wraps round midnight', () => {
    expect(sunShadowAt(23 * 60).strength).toBeCloseTo(sunShadowAt(-60).strength)
  })
})
