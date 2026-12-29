import { describe, expect, it } from 'vitest'
import { WARE } from '../constants/meals'
import { foodColours, withBite } from './mealPixels'

const SIDE = 16
const RGBA = 4
const [CHINA, SOUP, OUTLINE] = [0xf4ece0, 0xe08030, 0x2a1410]

/** A small picture from what colour each pixel has. */
function picture(colourAt: (x: number, y: number) => number | undefined): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(SIDE * SIDE * RGBA)
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const colour = colourAt(x, y)
      if (colour === undefined) continue
      pixels.set([colour >> 16, (colour >> 8) & 255, colour & 255, 255], (y * SIDE + x) * RGBA)
    }
  return pixels
}
const solidAt = (pixels: Uint8ClampedArray, x: number, y: number) => pixels[(y * SIDE + x) * RGBA + 3] === 255

describe('the food of a dish', () => {
  it('leaves the bowl and its outline out of what goes into the mouth', () => {
    const bowl = picture((x, y) => {
      if (y < 4 || y > 13 || x < 2 || x > 13) return undefined
      if (y === 4 || y === 13) return OUTLINE
      return y < 9 && x > 3 && x < 12 ? SOUP : CHINA
    })
    expect(new Set(foodColours(bowl, SIDE, WARE.served))).toEqual(new Set([SOUP]))
  })

  it('takes a bite out of the upper right corner, wide enough to see through, and leaves the rest whole', () => {
    const loaf = picture((x, y) => (y >= 5 && y < 14 && x > 0 && x < 15 ? SOUP : undefined))
    const bitten = withBite(loaf, SIDE)
    const gap = [10, 11, 12, 13, 14].filter((x) => !solidAt(bitten, x, 5))
    expect(gap.length).toBeGreaterThanOrEqual(4)
    expect([1, 5, 8].every((x) => solidAt(bitten, x, 5))).toBe(true)
    expect([1, 8, 14].every((x) => solidAt(bitten, x, 13))).toBe(true)
  })
})
