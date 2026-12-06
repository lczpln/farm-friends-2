import { describe, expect, it } from 'vitest'
import { ART_DENSITY, atDensity } from '@ff2/shared'
import { ART_PORTRAIT_WIDTH_PX, MAX_PORTRAIT_ASPECT } from '../constants/render'
import { computeViewport } from './viewport'

/** At density 2 a whole zoom step is twice as coarse, so a phone can land up to about 11% off the target width. */
const WIDTH_TOLERANCE = 0.12

describe('computeViewport', () => {
  it('shows about 180 density-1 art px across an upright phone, at a whole device zoom', () => {
    const viewport = computeViewport(412, 915, 2.625)
    expect(viewport.deviceZoom).toBe(6 / ART_DENSITY)
    expect(viewport.width).toBe(atDensity(180))
    expect(viewport.height).toBe(801)
    expect(viewport.cssZoom).toBeCloseTo(6 / ART_DENSITY / 2.625)
  })

  it('keeps the art width near the target on other phones', () => {
    for (const [width, height, ratio] of [
      [390, 844, 3],
      [360, 800, 3],
      [430, 932, 3],
    ] as const) {
      const viewport = computeViewport(width, height, ratio)
      expect(Number.isInteger(viewport.deviceZoom)).toBe(true)
      expect(Math.abs(viewport.width - ART_PORTRAIT_WIDTH_PX)).toBeLessThan(ART_PORTRAIT_WIDTH_PX * WIDTH_TOLERANCE)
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
