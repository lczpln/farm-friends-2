import { describe, expect, it } from 'vitest'
import { computeViewport } from './viewport'

describe('computeViewport', () => {
  it('shows exactly 480x270 art px on a 1080p screen at x4', () => {
    expect(computeViewport(1920, 1080, 1)).toEqual({ width: 480, height: 270, deviceZoom: 4, cssZoom: 4 })
  })

  it('uses device pixels on a high-density phone held upright', () => {
    const viewport = computeViewport(412, 915, 2.625)
    expect(viewport.deviceZoom).toBe(4)
    expect(viewport.width).toBe(271)
    expect(viewport.height).toBe(601)
    expect(viewport.cssZoom).toBeCloseTo(4 / 2.625)
  })

  it('never scales below one device pixel per art pixel', () => {
    expect(computeViewport(200, 150, 1)).toEqual({ width: 200, height: 150, deviceZoom: 1, cssZoom: 1 })
  })
})
