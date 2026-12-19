import { describe, expect, it } from 'vitest'
import { dustBandShare, fireflyGlow, fireflyOffset, goldenShare, haloShare, leafPath } from './ambientShapes'

describe('the small life in the air', () => {
  const windows = [{ from: 360, peak: 420, to: 510 }]

  it('raises sun dust only in a golden hour, strongest at its peak', () => {
    expect(goldenShare(300, windows)).toBe(0)
    expect(goldenShare(390, windows)).toBeCloseTo(0.5)
    expect(goldenShare(420, windows)).toBe(1)
    expect(goldenShare(720, windows)).toBe(0)
  })

  it('keeps a firefly within its wander from its spot', () => {
    const offset = { x: 0, y: 0 }
    for (let ms = 0; ms < 9000; ms += 250) {
      expect(fireflyOffset(ms, 0.3, { x: 20, y: 10 }, 9000, offset)).toBe(offset)
      const { x, y } = offset
      expect(Math.abs(x)).toBeLessThanOrEqual(20)
      expect(Math.abs(y)).toBeLessThanOrEqual(10)
    }
  })

  it('blinks a firefly: fades in, holds through its lit share, fades out, dark the rest', () => {
    expect(fireflyGlow(175, 0, 2000, 0.65, 350)).toBeCloseTo(0.5)
    expect(fireflyGlow(600, 0, 2000, 0.65, 350)).toBe(1)
    expect(fireflyGlow(1500, 0, 2000, 0.65, 350)).toBe(0)
  })

  it('gives a firefly a halo strongest at its heart and gone at its radius', () => {
    expect(haloShare(0, 14)).toBe(1)
    expect(haloShare(7, 14)).toBeGreaterThan(0)
    expect(haloShare(14, 14)).toBe(0)
  })

  it('lays sun dust in slanting bands with dark gaps between', () => {
    expect(dustBandShare(30, 0, 120)).toBe(1)
    expect(dustBandShare(90, 0, 120)).toBe(0)
    // Down one px and right two stays in the same band: the bands slant down-right from the sun in the upper left.
    expect(dustBandShare(32, 1, 120)).toBeCloseTo(dustBandShare(30, 0, 120))
  })
})

describe('a falling leaf', () => {
  const look = { swing: 10, swingRise: 3, swingMs: 1000, fallSpeed: 30 }

  it('swings like a pendulum, rising a little at each turn, while it falls', () => {
    const middle = leafPath(0, 0, look)
    const turn = leafPath(250, 0, look)
    expect(middle.x).toBe(0)
    expect(turn.x).toBeCloseTo(10)
    expect(turn.y).toBeCloseTo(30 * 0.25 - 3)
    expect(leafPath(2000, 0, look).y).toBeCloseTo(60)
  })
})
