import { describe, expect, it } from 'vitest'
import { figureShadowReach, NO_SKY, shadowSweep, skyShadowShare, sunShadowAt, tippedShadowShift } from './sunShadow'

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

  it('is cast by the moon at night, hardly by a new one, and weakened by a storm', () => {
    const night = { ...NO_SKY, lights: 1 }
    expect(skyShadowShare({ ...NO_SKY, moonlight: 1 })).toBe(1)
    expect(skyShadowShare({ ...night, moonlight: 1 })).toBeGreaterThan(1)
    expect(skyShadowShare(night)).toBeLessThan(1)
    expect(skyShadowShare({ ...NO_SKY, storm: 1 })).toBeLessThan(1)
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

  it("takes a falling tree's shadow from where it lay to right under the crown, a step at a time, either way", () => {
    const crown = 110
    const casts = [
      { x: 30, y: 10 },
      { x: 70, y: 24 },
    ]
    for (const cast of casts)
      for (const side of [1, -1]) {
        let last = tippedShadowShift(crown, 0, 1, cast)
        expect(last).toEqual({ x: 0, y: 0 })
        for (let degrees = 1; degrees <= 90; degrees++) {
          const shift = tippedShadowShift(crown, side * degrees, 1, cast)
          expect(Math.hypot(shift.x - last.x, shift.y - last.y)).toBeLessThan(5)
          last = shift
        }
        expect(cast.x + last.x).toBe(side * crown)
        expect(cast.y + last.y).toBeCloseTo(0)
      }
  })
})
