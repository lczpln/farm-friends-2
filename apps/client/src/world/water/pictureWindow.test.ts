import { describe, expect, it } from 'vitest'
import { pictureWindow, waterInView } from './pictureWindow'

const river = { x: -500, y: 0, width: 1200, height: 600 }

describe('pictureWindow', () => {
  it('keeps one size while the view moves, so a walk never makes a new picture', () => {
    const at = (x: number, y: number) => pictureWindow({ x, y, width: 360, height: 800 }, river)
    const { width, height } = at(0, 0)
    for (const window of [at(-700.4, -90), at(33.7, 120.2), at(900, 599)])
      expect(window).toMatchObject({ width, height })
  })

  it('covers all the water the view shows and never reaches out of it', () => {
    for (const x of [-700, -460.5, 100, 660]) {
      const view = { x, y: 150.5, width: 360, height: 300 }
      const window = pictureWindow(view, river)
      const wet = waterInView(view, river)!
      expect(window.x).toBeLessThanOrEqual(wet.x)
      expect(window.x + window.width).toBeGreaterThanOrEqual(wet.x + wet.width)
      expect(window.y).toBeLessThanOrEqual(wet.y)
      expect(window.y + window.height).toBeGreaterThanOrEqual(wet.y + wet.height)
      expect(window.x).toBeGreaterThanOrEqual(river.x)
      expect(window.x + window.width).toBeLessThanOrEqual(river.x + river.width)
    }
  })

  it('stops at the water itself when the view is zoomed far out', () => {
    expect(pictureWindow({ x: -5000, y: -5000, width: 9999, height: 9999 }, river)).toEqual(river)
  })
})

describe('waterInView', () => {
  it('is nothing while no water is on the screen, so nothing is painted', () => {
    expect(waterInView({ x: 0, y: 601, width: 360, height: 800 }, river)).toBeUndefined()
  })
})
