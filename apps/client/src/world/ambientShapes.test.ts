import { describe, expect, it } from 'vitest'
import { fireflyGlow, fireflyOffset, goldenShare } from './ambientShapes'

describe('the small life in the air', () => {
  const windows = [{ from: 360, peak: 420, to: 510 }]

  it('raises sun dust only in a golden hour, strongest at its peak', () => {
    expect(goldenShare(300, windows)).toBe(0)
    expect(goldenShare(390, windows)).toBeCloseTo(0.5)
    expect(goldenShare(420, windows)).toBe(1)
    expect(goldenShare(720, windows)).toBe(0)
  })

  it('keeps a firefly within its wander from its spot', () => {
    for (let ms = 0; ms < 9000; ms += 250) {
      const { x, y } = fireflyOffset(ms, 0.3, { x: 20, y: 10 }, 9000)
      expect(Math.abs(x)).toBeLessThanOrEqual(20)
      expect(Math.abs(y)).toBeLessThanOrEqual(10)
    }
  })

  it('blinks a firefly: lit for its share of each blink, dark the rest', () => {
    expect(fireflyGlow(500, 0, 2000, 0.5)).toBe(1)
    expect(fireflyGlow(1500, 0, 2000, 0.5)).toBe(0)
  })
})
