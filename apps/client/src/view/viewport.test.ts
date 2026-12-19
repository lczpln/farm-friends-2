import { describe, expect, it } from 'vitest'
import { isDesktopLayout } from '../constants/render'
import { computeViewport } from './viewport'

describe('computeViewport', () => {
  it.each([
    [320, 568],
    [328, 568],
    [375, 548],
    [393, 682],
    [393, 852 - 59 - 34],
    [412, 915],
    [768, 1024],
    [1024, 1366],
    [1366, 1024],
  ])('fits the five-column panel, tabs and HUD in %i × %i safe CSS pixels', (w, h) => {
    const { width, height, cssZoom } = computeViewport(w, h, false)
    expect((width - 324) / 2).toBeGreaterThanOrEqual(18)
    expect(height - 460 - 52 - 64).toBeGreaterThanOrEqual(64)
    expect(width * cssZoom).toBeLessThanOrEqual(w + 1)
    expect(height * cssZoom).toBeLessThanOrEqual(h + 1)
    expect(cssZoom).toBeCloseTo(Math.min(w / 360, h / 640))
  })

  it('avoids a jump in HUD size as the available width crosses 328px', () => {
    expect(computeViewport(320, 568, false).cssZoom).toEqual(computeViewport(328, 568, false).cssZoom)
  })

  it('fills the short phone and portrait tablet with extra map instead of stretching art', () => {
    expect(computeViewport(393, 682, false).width).toBe(369)
    expect(computeViewport(768, 1024, false)).toEqual({ width: 480, height: 640, cssZoom: 1.6 })
  })

  it('reserves the desktop layout for wide pointer-driven windows', () => {
    expect(isDesktopLayout(computeViewport(1199, 800, true).width)).toBe(false)
    expect(isDesktopLayout(computeViewport(1366, 1024, false).width)).toBe(false)
    expect(isDesktopLayout(computeViewport(1200, 800, true).width)).toBe(true)
    expect(computeViewport(1440, 900, true)).toEqual({ width: 1024, height: 640, cssZoom: 1.40625 })
  })
  it.each([
    [1200, 1100],
    [1366, 768],
    [1920, 1080],
    [2560, 1440],
    [3440, 1440],
  ])('fills a %i × %i desktop without distorting the world', (w, h) => {
    const { width, height, cssZoom } = computeViewport(w, h, true)
    expect(Math.abs(width * cssZoom - w)).toBeLessThanOrEqual(cssZoom / 2)
    expect(Math.abs(height * cssZoom - h)).toBeLessThanOrEqual(cssZoom / 2)
    expect(width - 324 - 20).toBeGreaterThan(width / 2)
    expect(height).toBeGreaterThanOrEqual(640)
  })
})
