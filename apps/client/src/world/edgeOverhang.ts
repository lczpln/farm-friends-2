import { isPointInPolygon, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'

/** A row of neighbouring pixels (world px). */
export interface PixelRun {
  x: number
  y: number
  width: number
}

const RGBA_BYTES = 4
const ALPHA_OFFSET = 3
const PIXEL_CENTRE = 0.5

/** The rows of a picture's drawn pixels (`rgba`, its top left corner at `at`) that lie past the ground's outline. */
export function overhangRuns(
  rgba: ArrayLike<number>,
  size: { width: number; height: number },
  at: Readonly<Vec2>,
  outline: readonly Vec2[],
): PixelRun[] {
  const runs: PixelRun[] = []
  for (let row = 0; row < size.height; row++) {
    let run: PixelRun | undefined
    for (let column = 0; column < size.width; column++) {
      const drawn = rgba[(row * size.width + column) * RGBA_BYTES + ALPHA_OFFSET]! > 0
      const x = at.x + column
      const y = at.y + row
      if (!drawn || isPointInPolygon(x + PIXEL_CENTRE, y + PIXEL_CENTRE, outline)) {
        run = undefined
        continue
      }
      if (!run) runs.push((run = { x, y, width: 0 }))
      run.width++
    }
  }
  return runs
}

/** The rows of a piece image (no scale, no rotation) past the ground's outline. */
export function overhangOf(image: Phaser.GameObjects.Image, outline: readonly Vec2[]): PixelRun[] {
  const { cutX, cutY, cutWidth: width, cutHeight: height, source } = image.frame
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.drawImage(source.image as CanvasImageSource, cutX, cutY, width, height, 0, 0, width, height)
  const at = { x: Math.round(image.x - image.displayOriginX), y: Math.round(image.y - image.displayOriginY) }
  return overhangRuns(context.getImageData(0, 0, width, height).data, { width, height }, at, outline)
}
