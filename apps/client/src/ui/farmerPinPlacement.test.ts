import { describe, expect, it } from 'vitest'
import { isOutside, pinSpot, snapAngle, type ScreenBox } from './farmerPinPlacement'

const view: ScreenBox = { left: 0, top: 0, right: 360, bottom: 640 }
const free: ScreenBox = { left: 30, top: 90, right: 330, bottom: 560 }
const spot = () => ({ x: 0, y: 0, angle: 0 })

describe('farmer pin placement', () => {
  it('counts the farmer outside only when no pixel of them shows', () => {
    expect(isOutside(view, { left: 350, top: 100, right: 380, bottom: 160 })).toBe(false)
    expect(isOutside(view, { left: 360, top: 100, right: 390, bottom: 160 })).toBe(true)
    expect(isOutside(view, { left: 100, top: -60, right: 130, bottom: 0 })).toBe(true)
  })

  it('puts the pin where the ray to the farmer leaves the free area, pointing at them', () => {
    // Straight right of the middle (180, 325): the right side of the free area.
    const right = pinSpot(free, 900, 325, spot())
    expect(right).toEqual({ x: 330, y: 325, angle: 0 })
    // Far up and a little left: the top side, slid towards the farmer's column.
    const up = pinSpot(free, 100, -1000, spot())
    expect(up.y).toBe(90)
    expect(up.x).toBeLessThan(180)
    expect(up.x).toBeGreaterThan(160)
    expect(up.angle).toBeCloseTo(Math.atan2(-1325, -80))
  })

  it('never leaves the free area, even in a corner', () => {
    const corner = pinSpot(free, -5000, 5000, spot())
    expect(corner.x).toBeGreaterThanOrEqual(free.left)
    expect(corner.y).toBeLessThanOrEqual(free.bottom)
  })

  it('snaps the arrow to even turns', () => {
    expect(snapAngle(0.15, 16)).toBeCloseTo(0)
    expect(snapAngle(0.25, 16)).toBeCloseTo(Math.PI / 8)
  })
})
