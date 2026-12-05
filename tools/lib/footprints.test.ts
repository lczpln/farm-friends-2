import { describe, expect, it } from 'vitest'
import { footprintOfMask, type SpriteMask } from './footprints'

/** A mask of an iso box base: a diamond of `u` by `v` tiles, with its bottom corner at (bottomX, bottomY). */
function diamondMask(u: number, v: number, extra?: (x: number, y: number) => boolean): SpriteMask {
  const width = (u + v) * 16
  const bottomX = u * 16
  const bottomY = (u + v) * 8 + 20
  return {
    width,
    height: bottomY + 1,
    isOpaque: (x, y) => {
      if (extra?.(x, y)) return true
      const lineY = x <= bottomX ? bottomY - (bottomX - x) / 2 : bottomY - (x - bottomX) / 2
      return y <= lineY && y >= 10
    },
  }
}

describe('footprintOfMask', () => {
  it('reads a box base as a ground rectangle ending at the bottom corner', () => {
    const mask = diamondMask(3, 2)
    const pivotX = 3 * 16
    const pivotY = mask.height
    const footprint = footprintOfMask(mask, pivotX, pivotY)
    expect(footprint.uMax - footprint.uMin).toBeCloseTo(3, 0)
    expect(footprint.vMax - footprint.vMin).toBeCloseTo(2, 0)
    expect(footprint.uMax).toBeCloseTo(0, 0)
    expect(footprint.vMax).toBeCloseTo(0, 0)
  })

  it('ignores a canopy that overhangs far above the ground line', () => {
    const trunk: SpriteMask = {
      width: 60,
      height: 80,
      isOpaque: (x, y) => (y < 40 && x >= 0) || (x >= 28 && x <= 31 && y < 80),
    }
    const footprint = footprintOfMask(trunk, 30, 80)
    expect(footprint.uMax - footprint.uMin).toBeLessThan(0.5)
    expect(footprint.vMax - footprint.vMin).toBeLessThan(0.5)
  })
})
