import { describe, expect, it } from 'vitest'
import { diamondMark, MARK_PIXEL } from './diamondMask'

const SHAPE = { width: 64, height: 32, inset: 3, line: 2, contour: 1 }
const at = (mask: Uint8Array, x: number, y: number) => mask[y * SHAPE.width + x]

describe('diamondMark', () => {
  const mask = diamondMark(SHAPE)

  it('leaves the inset clear, so marks on neighbouring cells never touch', () => {
    for (let y = 0; y < SHAPE.inset; y++) {
      for (let x = 0; x < SHAPE.width; x++) expect(at(mask, x, y)).toBe(MARK_PIXEL.none)
    }
    expect(at(mask, 0, SHAPE.height / 2)).toBe(MARK_PIXEL.none)
  })

  it('reads from the middle out as fill, line, contour, clear', () => {
    const middle = SHAPE.width / 2
    const column = Array.from({ length: SHAPE.height / 2 }, (_, y) => at(mask, middle, y))
    expect(column.slice(0, SHAPE.inset).every((p) => p === MARK_PIXEL.none)).toBe(true)
    expect(column[SHAPE.inset]).toBe(MARK_PIXEL.contour)
    expect(column[SHAPE.inset + 1]).toBe(MARK_PIXEL.line)
    expect(column[SHAPE.inset + 2]).toBe(MARK_PIXEL.line)
    expect(column[SHAPE.inset + 3]).toBe(MARK_PIXEL.fill)
  })

  it('draws 2:1 stairs: the line is the same thickness on every row', () => {
    for (let y = SHAPE.inset + SHAPE.contour + SHAPE.line + 1; y < SHAPE.height / 2; y++) {
      let line = 0
      for (let x = 0; x < SHAPE.width / 2; x++) if (at(mask, x, y) === MARK_PIXEL.line) line++
      expect(line).toBeGreaterThanOrEqual(3)
      expect(line).toBeLessThanOrEqual(5)
    }
  })

  it('is symmetric left to right and top to bottom', () => {
    for (let y = 0; y < SHAPE.height; y++) {
      for (let x = 0; x < SHAPE.width; x++) {
        expect(at(mask, x, y)).toBe(at(mask, SHAPE.width - 1 - x, y))
        expect(at(mask, x, y)).toBe(at(mask, x, SHAPE.height - 1 - y))
      }
    }
  })
})
