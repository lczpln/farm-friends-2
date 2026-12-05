import { describe, expect, it } from 'vitest'
import { ART_PORTRAIT_WIDTH_PX, MAX_PORTRAIT_ASPECT } from '../constants/render'
import { computeViewport } from './viewport'

describe('computeViewport', () => {
  it('shows about 180 art px across an upright phone, at a whole device zoom', () => {
    const viewport = computeViewport(412, 915, 2.625)
    expect(viewport.deviceZoom).toBe(6)
    expect(viewport.width).toBe(180)
    expect(viewport.height).toBe(401)
    expect(viewport.cssZoom).toBeCloseTo(6 / 2.625)
  })

  it('keeps the art width near the target on other phones', () => {
    for (const [width, height, ratio] of [
      [390, 844, 3],
      [360, 800, 3],
      [430, 932, 3],
    ] as const) {
      const viewport = computeViewport(width, height, ratio)
      expect(Number.isInteger(viewport.deviceZoom)).toBe(true)
      expect(Math.abs(viewport.width - ART_PORTRAIT_WIDTH_PX)).toBeLessThan(ART_PORTRAIT_WIDTH_PX * 0.1)
    }
  })

  it('shows a portrait column in a landscape window', () => {
    const viewport = computeViewport(1920, 1080, 1)
    expect((viewport.width * viewport.cssZoom) / 1080).toBeLessThanOrEqual(MAX_PORTRAIT_ASPECT + 0.01)
    expect(viewport.height).toBeGreaterThan(viewport.width)
  })

  it('never scales below one device pixel per art pixel', () => {
    expect(computeViewport(100, 220, 1).deviceZoom).toBe(1)
  })
})
