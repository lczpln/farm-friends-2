import { describe, expect, it } from 'vitest'
import { GATE_TAG } from '../constants/trail'
import { gateInSight, insetInView } from './gateSight'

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

  it('measures the inset to the closest edge in screen px', () => {
    const view = { left: 100, right: 900, top: 0, bottom: 1600 }
    expect(insetInView({ x: 200, y: 800 }, view, 0.5)).toBe(50)
    expect(insetInView({ x: 950, y: 800 }, view, 1)).toBe(-50)
  })
})
