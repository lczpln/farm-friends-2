import { describe, expect, it } from 'vitest'
import { MAX_RENDER_SCALE } from '../constants/render'
import { computeRenderScale, scaleCanvasRect } from './hiDpiCanvas'

describe('hiDpiCanvas', () => {
  it('computes render scale from cssZoom and dpr, clamped to [1, MAX_RENDER_SCALE]', () => {
    expect(computeRenderScale(1.09, 3)).toBe(MAX_RENDER_SCALE)
    expect(computeRenderScale(1.08, 2)).toBe(MAX_RENDER_SCALE)
    expect(computeRenderScale(0.9, 2)).toBeCloseTo(1.8)
    expect(computeRenderScale(1.5, 1)).toBeCloseTo(1.5)
    expect(computeRenderScale(0.8, 1)).toBe(1)
    expect(computeRenderScale(1, 0)).toBe(1)
    expect(computeRenderScale(1, Number.NaN)).toBe(1)
  })

  it('scales logical viewport/scissor rects to physical canvas dimensions', () => {
    expect(scaleCanvasRect([0, 0, 360, 780], 360, 780, 1080, 2340)).toEqual([0, 0, 1080, 2340])
    expect(scaleCanvasRect([10, 20, 100, 200], 360, 780, 720, 1560)).toEqual([20, 40, 200, 400])
  })
})
