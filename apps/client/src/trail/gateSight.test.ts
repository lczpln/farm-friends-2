import { describe, expect, it } from 'vitest'
import { GATE_TAG } from '../constants/trail'
import { gateFitsView, gateInSight, insetInView, nearestFirst } from './gateSight'

const { showTiles, hideTiles, sight } = GATE_TAG
const FAR = { farmerTiles: Infinity, lookTiles: 0, insetPx: -1 }

describe('gate plaque in sight', () => {
  it('shows a gate the camera is on with the farmer far away', () => {
    expect(gateInSight({ ...FAR, insetPx: sight.showInsetPx }, false)).toBe(true)
    expect(gateInSight(FAR, true)).toBe(false)
  })

  it('shows a gate near the farmer before it comes into view', () => {
    expect(gateInSight({ ...FAR, farmerTiles: showTiles }, false)).toBe(true)
  })

  it('keeps a plaque that is up between the show and hide edges', () => {
    const between = [
      { ...FAR, insetPx: (sight.showInsetPx + sight.hideInsetPx) / 2 },
      { ...FAR, farmerTiles: (showTiles + hideTiles) / 2 },
    ]
    for (const at of between) expect([gateInSight(at, false), gateInSight(at, true)]).toEqual([false, true])
  })

  it('fits a gate only when it and its bubbles are clear of the edges and the HUD', () => {
    const view = { left: 0, right: 360, top: 0, bottom: 640 }
    const room = { side: 48, aboveAnchor: 100, hudBottom: 60 }
    const fits = (x: number, y: number, zoom = 1) => gateFitsView({ x, y }, { x, y: y - 40 }, view, zoom, room)
    expect(fits(180, 320)).toBe(true)
    expect(fits(340, 320)).toBe(false)
    expect(fits(180, 190)).toBe(false)
    expect(fits(180, 700)).toBe(false)
    // Zoomed out the bubbles keep their size on the screen, so they need more of the world.
    expect(fits(180, 320, 0.5)).toBe(false)
  })

  it('measures the inset to the closest edge in screen px', () => {
    const view = { left: 100, right: 900, top: 0, bottom: 1600 }
    expect(insetInView({ x: 200, y: 800 }, view, 0.5)).toBe(50)
    expect(insetInView({ x: 950, y: 800 }, view, 1)).toBe(-50)
  })
})

describe('order the plaques take their places in', () => {
  it('starts with the nearest gate and keeps the order of the others', () => {
    expect([...nearestFirst(['a', 'b', 'c'], 'b')]).toEqual(['b', 'a', 'c'])
    expect([...nearestFirst(['a', 'b'], undefined)]).toEqual(['a', 'b'])
  })
})
