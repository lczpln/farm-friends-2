import { describe, expect, it } from 'vitest'
import { GRAPHICS_LOOK, type GraphicsLevel } from '../constants/graphics'
import { canvasFit, scaleCanvasRect } from './hiDpiCanvas'
import { FAR_ZOOM } from './worldZoom'

describe('hiDpiCanvas', () => {
  const fitAt = (level: GraphicsLevel, cssZoom: number, dpr: number) =>
    canvasFit(cssZoom, dpr, GRAPHICS_LOOK[level].mostScale)

  it.each([
    { phone: 'a cheap Android, 720 px across', cssZoom: 1, dpr: 2, screenPx: 2, high: 2, ultra: 2 },
    { phone: 'most Androids, 1080 px across', cssZoom: 1, dpr: 3, screenPx: 3, high: 1.5, ultra: 3 },
    { phone: 'an iPhone 15', cssZoom: 393 / 360, dpr: 3, screenPx: 3.275, high: 3.275 / 2, ultra: 3.275 },
    { phone: 'an iPhone SE', cssZoom: 375 / 360, dpr: 2, screenPx: 75 / 36, high: 75 / 36, ultra: 75 / 36 },
  ])('draws for $phone', ({ cssZoom, dpr, screenPx, high, ultra }) => {
    expect(fitAt('low', cssZoom, dpr)).toEqual({ scale: 1, isCrisp: true })
    expect(fitAt('medium', cssZoom, dpr)).toEqual({ scale: 1, isCrisp: true })
    expect(fitAt('high', cssZoom, dpr).scale).toBeCloseTo(high)
    expect(fitAt('ultra', cssZoom, dpr).scale).toBeCloseTo(ultra)
    for (const scale of [high, ultra]) expect((screenPx / scale) % 1).toBeCloseTo(0)
  })

  it('never draws under the size of the art, and blends the px a small screen cannot show as even squares', () => {
    for (const level of ['low', 'high', 'ultra'] as const) {
      expect(fitAt(level, 0.8, 1)).toEqual({ scale: 1, isCrisp: false })
      expect(fitAt(level, 1, Number.NaN).scale).toBe(1)
    }
    expect(fitAt('medium', 1.5, 1)).toEqual({ scale: 1, isCrisp: false })
  })

  it.each([
    { cssZoom: 1, dpr: 3, scale: 1.5, isCrisp: true },
    { cssZoom: 393 / 360, dpr: 3, scale: 3.275 / 2, isCrisp: true },
    { cssZoom: 1, dpr: 2, scale: 1 / FAR_ZOOM, isCrisp: false },
    { cssZoom: 1, dpr: 1, scale: 1, isCrisp: false },
  ])(
    'gives each art px of a world seen from away its own canvas px at $dpr px a point',
    ({ scale, isCrisp, ...screen }) => {
      for (const level of ['low', 'medium'] as const) {
        const fit = canvasFit(screen.cssZoom, screen.dpr, GRAPHICS_LOOK[level].mostScale, FAR_ZOOM)
        expect(fit.scale).toBeCloseTo(scale)
        expect(fit.isCrisp).toBe(isCrisp)
      }
      const { mostScale } = GRAPHICS_LOOK.ultra
      expect(canvasFit(screen.cssZoom, screen.dpr, mostScale, FAR_ZOOM)).toEqual(
        canvasFit(screen.cssZoom, screen.dpr, mostScale),
      )
    },
  )

  it('scales logical viewport/scissor rects to physical canvas dimensions', () => {
    expect(scaleCanvasRect([0, 0, 360, 780], 360, 780, 1080, 2340)).toEqual([0, 0, 1080, 2340])
    expect(scaleCanvasRect([10, 20, 100, 200], 360, 780, 720, 1560)).toEqual([20, 40, 200, 400])
  })
})
