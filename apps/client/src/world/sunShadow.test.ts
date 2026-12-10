import { describe, expect, it } from 'vitest'
import { figureShadowReach, shadowSweep, sunShadowAt } from './sunShadow'

describe('ground shadows by the sun', () => {
  it('lies as drawn at noon, long and still crisp in the low sun, faint at night', () => {
    const noon = sunShadowAt(12 * 60)
    const morning = sunShadowAt(6 * 60 + 30)
    expect(noon.length).toBe(1)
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

  it('keeps every shadow touching its piece: the drawn mask stays put, a longer one is swept out of it', () => {
    for (let minute = 0; minute < 24 * 60; minute += 10) {
      for (const height of [10, 40, 150]) {
        const sweep = shadowSweep(height, sunShadowAt(minute))
        expect(sweep[0]).toEqual({ x: 0, y: 0 })
        for (let i = 1; i < sweep.length; i++) {
          // One art px apart at most, so the stamps join with no gap; never toward the lit upper left.
          expect(Math.abs(sweep[i]!.x - sweep[i - 1]!.x)).toBeLessThanOrEqual(1)
          expect(Math.abs(sweep[i]!.y - sweep[i - 1]!.y)).toBeLessThanOrEqual(1)
          expect(sweep[i]!.x).toBeGreaterThanOrEqual(sweep[i - 1]!.x)
          expect(sweep[i]!.y).toBeGreaterThanOrEqual(sweep[i - 1]!.y)
        }
      }
    }
  })

  it('grows with the piece: a house throws a longer evening shadow than a barrel, noon adds nothing', () => {
    const evening = sunShadowAt(17 * 60 + 30)
    const reach = (height: number) => shadowSweep(height, evening).at(-1)!.x
    expect(reach(150)).toBeGreaterThan(reach(40))
    expect(shadowSweep(150, sunShadowAt(12 * 60))).toEqual([{ x: 0, y: 0 }])
  })

  it("lays the farmer's shadow as long as the pieces' at that hour: short at noon, longer in the low sun", () => {
    expect(figureShadowReach(sunShadowAt(17 * 60 + 30))).toBeGreaterThan(figureShadowReach(sunShadowAt(12 * 60)))
    expect(figureShadowReach(sunShadowAt(12 * 60))).toBeGreaterThan(0)
  })
})
