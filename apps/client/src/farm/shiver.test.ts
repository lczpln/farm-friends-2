import { describe, expect, it } from 'vitest'
import { FRUIT_PICK_FEEL, WILD_HIT_FEEL } from '../constants/wilds'
import { shiverAngle } from './shiver'

describe('shiverAngle', () => {
  it('leans away from the blow first and stands still at the end', () => {
    expect(shiverAngle(0, 1)).toBe(WILD_HIT_FEEL.shakeDegrees)
    expect(shiverAngle(0, -1)).toBe(-WILD_HIT_FEEL.shakeDegrees)
    expect(shiverAngle(1, 1)).toBeCloseTo(0)
  })

  it('follows the feel it is given', () => {
    expect(shiverAngle(0, 1, FRUIT_PICK_FEEL)).toBe(FRUIT_PICK_FEEL.shakeDegrees)
    expect(shiverAngle(1, 1, FRUIT_PICK_FEEL)).toBeCloseTo(0)
  })

  it('swings back past upright once per shiver, each swing smaller', () => {
    const samples = Array.from({ length: 200 }, (_, i) => shiverAngle(i / 200, 1))
    const crossings = samples.slice(1).filter((angle, i) => Math.sign(angle) !== Math.sign(samples[i]!)).length
    expect(crossings).toBe(WILD_HIT_FEEL.shivers * 2)
    const peaks = [0, 1, 2].map((n) => Math.abs(shiverAngle(n / WILD_HIT_FEEL.shivers, 1)))
    expect(peaks[1]).toBeLessThan(peaks[0]!)
    expect(peaks[2]).toBeLessThan(peaks[1]!)
  })
})
