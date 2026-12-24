import { describe, expect, it } from 'vitest'
import { holds, overlaps, viewOf } from './viewWindow'

const camera = { scrollX: 1000, scrollY: 500, width: 360, height: 780, zoom: 1 }

describe('the window round the view on a long map (#671)', () => {
  it('is the view and its margin, round the same middle at any zoom', () => {
    expect(viewOf(camera)).toEqual({ x: 1000, y: 500, width: 360, height: 780 })
    expect(viewOf(camera, 100)).toEqual({ x: 900, y: 400, width: 560, height: 980 })
    const far = viewOf({ ...camera, zoom: 0.5 })
    expect(far).toEqual({ x: 820, y: 110, width: 720, height: 1560 })
  })

  it('lasts while the view stays inside it', () => {
    const held = viewOf(camera, 100)
    expect(holds(held, viewOf({ ...camera, scrollX: 1100 }))).toBe(true)
    expect(holds(held, viewOf({ ...camera, scrollX: 1101 }))).toBe(false)
  })

  it('takes in whatever reaches into it', () => {
    const view = viewOf(camera)
    expect(overlaps(view, { x: 900, y: 600, width: 101, height: 10 })).toBe(true)
    expect(overlaps(view, { x: 900, y: 600, width: 100, height: 10 })).toBe(false)
  })
})
