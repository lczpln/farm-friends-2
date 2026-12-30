import { describe, expect, it } from 'vitest'
import { STICKER } from '../constants/reactions'
import { stepsAside, stickerScale } from './stickerPlace'

describe('a sticker', () => {
  it('grows in, stands whole, shrinks and is gone', () => {
    const { ms, enters, leaves } = STICKER
    expect(stickerScale(0)).toBe(enters.scales[0])
    expect(stickerScale(enters.scales.length * enters.stepMs)).toBe(1)
    expect(stickerScale(ms - leaves.scales.length * leaves.stepMs - 1)).toBe(1)
    expect(stickerScale(ms - 1)).toBe(leaves.scales.at(-1))
    expect(stickerScale(ms)).toBe(0)
  })
})

describe('stickers side by side', () => {
  const { x: wide, y: high } = STICKER.apart

  it('stay over their owners when nobody is near', () => {
    expect(
      stepsAside([
        { x: 0, y: 0 },
        { x: wide, y: 0 },
        { x: 5, y: high },
      ]),
    ).toEqual([0, 0, 0])
  })

  it('open up evenly to both sides when their owners stand together', () => {
    const feet = [
      { x: 10, y: 0 },
      { x: 0, y: 3 },
    ]
    const [right, left] = stepsAside(feet) as [number, number]
    expect(feet[0]!.x + right - (feet[1]!.x + left)).toBeGreaterThanOrEqual(wide - 1)
    expect(Math.abs(right + left)).toBeLessThanOrEqual(1)
  })
})
