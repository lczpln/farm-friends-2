import { PNG } from 'pngjs'
import { describe, expect, it } from 'vitest'
import type { AsepriteHashSheet } from '../pack-character-sheets'
import { cutHorseFronts } from './horseFront'

const COAT = [150, 90, 40, 255]
const SHADED = [120, 70, 30, 255]
const RIDER = [184, 140, 192, 255]
const NOTHING = [0, 0, 0, 0]

/** Two frames of three pixels in a row: the horse alone, then with the rider's shape on it. */
function sheetOf(alone: number[][], ridden: number[][]): { png: PNG; sheet: AsepriteHashSheet } {
  const png = new PNG({ width: 6, height: 1 })
  png.data = Buffer.from([...alone, ...ridden].flat())
  const frame = (x: number) => ({ frame: { x, y: 0, w: 3, h: 1 }, duration: 100 })
  return {
    png,
    sheet: {
      frames: { 'walk-down 0': frame(0), 'walk-frente-down 0': frame(3) },
      meta: { size: { w: 6, h: 1 } },
    },
  }
}

const pixels = ({ data }: PNG) => Array.from({ length: 6 }, (_, i) => [...data.subarray(i * 4, i * 4 + 4)])

describe('what of a horse passes in front of its rider', () => {
  it('keeps the horse where the rider does not hide it, in its own colours', () => {
    const { png, sheet } = sheetOf([COAT, COAT, NOTHING], [SHADED, RIDER, RIDER])
    cutHorseFronts(png, sheet)
    expect(pixels(png)).toEqual([COAT, COAT, NOTHING, COAT, NOTHING, NOTHING])
    cutHorseFronts(png, sheet)
    expect(pixels(png)).toEqual([COAT, COAT, NOTHING, COAT, NOTHING, NOTHING])
  })

  it('refuses a horse with the purple that marks the rider', () => {
    const { png, sheet } = sheetOf([RIDER, COAT, COAT], [COAT, COAT, COAT])
    expect(() => cutHorseFronts(png, sheet)).toThrow('purple')
  })
})
