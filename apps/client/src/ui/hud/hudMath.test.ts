import { describe, expect, it } from 'vitest'
import { XP_RING } from '../../constants/hud'
import { energySegments, isDaytime, ringPixel, segmentSpans } from './hudMath'

describe('energy bar', () => {
  it('cuts the energy into segments of ten, the last one part full', () => {
    expect(energySegments(100, 100)).toEqual({ count: 10, full: 10, partial: 0 })
    expect(energySegments(73, 100)).toEqual({ count: 10, full: 7, partial: 0.3 })
    expect(energySegments(-5, 100)).toEqual({ count: 10, full: 0, partial: 0 })
    expect(energySegments(120, 120).count).toBe(12)
  })

  it('lays segments edge to edge on whole pixels, gaps between them', () => {
    const spans = segmentSpans(103, 10, 1)
    expect(spans[0]).toEqual({ x: 0, width: 10 })
    const last = spans[9]!
    expect(last.x + last.width).toBe(103)
    expect(spans.every((s) => Number.isInteger(s.x) && Number.isInteger(s.width))).toBe(true)
  })
})

describe('XP ring', () => {
  const middle = XP_RING.size / 2
  const top = { x: middle, y: middle - (XP_RING.bandFrom + XP_RING.bandTo) / 2 }
  const bottom = { x: middle, y: middle + (XP_RING.bandFrom + XP_RING.bandTo) / 2 - 1 }

  it('fills clockwise from the top', () => {
    expect(ringPixel(top.x, top.y, 0)).toMatch(/^groove/)
    expect(ringPixel(top.x, top.y, 0.1)).toMatch(/^gold/)
    expect(ringPixel(bottom.x, bottom.y, 0.4)).toMatch(/^groove/)
    expect(ringPixel(bottom.x, bottom.y, 0.6)).toMatch(/^gold/)
  })

  it('leaves the medal inside and the corners outside empty', () => {
    expect(ringPixel(middle, middle, 1)).toBe('none')
    expect(ringPixel(0, 0, 1)).toBe('none')
  })
})

describe('day clock', () => {
  it('shows the sun from 6h to 18h', () => {
    expect(isDaytime(6 * 60)).toBe(true)
    expect(isDaytime(18 * 60 - 1)).toBe(true)
    expect(isDaytime(18 * 60)).toBe(false)
    expect(isDaytime(5 * 60 + 59)).toBe(false)
  })
})
