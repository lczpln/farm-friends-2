import { describe, expect, it } from 'vitest'
import { readView, worldAt, wrapShare } from './rainField'

const SIZE = 400
/** A drop standing still in the world, after the view's middle went from 0 to `middle`. */
const seenAfterPan = (share: number, middle: number) => worldAt(wrapShare(share - middle / SIZE), middle, SIZE)

describe('rain field', () => {
  it('keeps every part of the view as full after a drag of any length', () => {
    const drops = Array.from({ length: 100 }, (_, n) => (n + 0.5) / 100)
    for (const middle of [30, -170, 399, -2750]) {
      const quarters = [0, 0, 0, 0]
      for (const share of drops) {
        const inBox = (seenAfterPan(share, middle) - (middle - SIZE / 2)) / SIZE
        quarters[Math.floor(inBox * 4)]! += 1
      }
      for (const count of quarters) expect(count).toBeCloseTo(25, -1)
    }
  })

  it('leaves a drop still in view where it was in the world', () => {
    expect(seenAfterPan(0.5, 60)).toBeCloseTo(0)
    expect(seenAfterPan(0.25, -60)).toBeCloseTo(-100)
  })

  it('reads the view from the camera of this frame, wider when zoomed out', () => {
    const view = readView(
      { x: 0, y: 0, width: 0, height: 0 },
      { scrollX: 100, scrollY: 50, width: 360, height: 640, zoom: 0.5 },
    )
    expect(view).toEqual({ x: 280, y: 370, width: 720, height: 1280 })
  })
})
