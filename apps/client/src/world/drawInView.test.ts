import { describe, expect, it } from 'vitest'
import { isOffView, type Picture } from './drawInView'

const view = { x: 1000, y: 500, width: 360, height: 780 }
/** A tree of 100 x 200 px that stands on its foot, the middle of its bottom edge. */
const tree = (over: Partial<Picture> = {}): Picture => ({
  x: 1100,
  y: 700,
  width: 100,
  height: 200,
  displayOriginX: 50,
  displayOriginY: 200,
  scaleX: 1,
  scaleY: 1,
  rotation: 0,
  scrollFactorX: 1,
  scrollFactorY: 1,
  ...over,
})
const isOff = (over: Partial<Picture>, margin = 0) => isOffView(tree(over), view, margin)

describe('drawing only what is in view', () => {
  it('keeps a piece while any of it reaches into the view, by its picture and not its foot', () => {
    expect(isOff({ x: 950 })).toBe(false)
    expect(isOff({ x: 949 })).toBe(true)
    expect(isOff({ x: 1410 })).toBe(false)
    expect(isOff({ x: 1411 })).toBe(true)
    expect(isOff({ y: 500 })).toBe(false)
    expect(isOff({ y: 499 })).toBe(true)
    // The foot is far under the screen, the crown still shows.
    expect(isOff({ y: 1480 })).toBe(false)
    expect(isOff({ y: 1481 })).toBe(true)
  })

  it('leaves the margin round the view drawn', () => {
    expect(isOff({ x: 886 }, 64)).toBe(false)
    expect(isOff({ x: 885 }, 64)).toBe(true)
  })

  it('measures a mirrored or scaled picture as it is drawn', () => {
    // Mirrored about its left edge, it covers the 100 px left of x.
    expect(isOff({ x: 1460, displayOriginX: 0, scaleX: -1 })).toBe(false)
    expect(isOff({ x: 1461, displayOriginX: 0, scaleX: -1 })).toBe(true)
    expect(isOff({ x: 900, scaleX: 2 })).toBe(false)
  })

  it('always draws what is turned or fixed to the screen', () => {
    expect(isOff({ x: 0, rotation: 0.1 })).toBe(false)
    expect(isOff({ x: 0, scrollFactorX: 0, scrollFactorY: 0 })).toBe(false)
  })
})
