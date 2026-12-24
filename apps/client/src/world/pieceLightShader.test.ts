import { expect, it } from 'vitest'
import { artPxPerPixel } from './pieceLightShader'

it('measures a lamp in the same px as the screen it lights, so its light never slides with the view', () => {
  const sharp = { canvas: { width: 720 } as HTMLCanvasElement }
  expect(artPxPerPixel(sharp, { useCanvas: true, width: 360 })).toBe(0.5)
  // A mask or a filter is drawn on a texture of its own, one art px to a pixel on any screen.
  expect(artPxPerPixel(sharp, { useCanvas: false, width: 360 })).toBe(1)
})
