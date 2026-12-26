import { describe, expect, it } from 'vitest'
import { FLOAT_LABEL, TOUCH_FEEDBACK } from '../../constants/ui'
import { aboveTouch, clearOfFarmer, clearOfTargets } from './touchPoint'

const screen = { width: 360, height: 640 }

describe('aboveTouch', () => {
  it('lifts the feedback above the finger and pulls it towards the middle', () => {
    const { lift, inward } = TOUCH_FEEDBACK
    expect(aboveTouch({ x: 100, y: 300 }, screen)).toEqual({ x: 100 + inward, y: 300 - lift })
    expect(aboveTouch({ x: 300, y: 300 }, screen)).toEqual({ x: 300 - inward, y: 300 - lift })
  })

  it('keeps it inside the screen near an edge', () => {
    const { margin } = TOUCH_FEEDBACK
    expect(aboveTouch({ x: 0, y: 0 }, screen)).toEqual({ x: margin, y: margin })
    expect(aboveTouch({ x: 360, y: 10 }, screen)).toEqual({ x: 360 - margin, y: margin })
  })
})

describe('clearOfFarmer', () => {
  const farmer = { x: 180, headTop: 280 }

  it('lifts an answer that would sit on the farmer whole over his head', () => {
    const bottom = clearOfFarmer({ x: 190, y: 300 }, farmer).y + TOUCH_FEEDBACK.label.halfHeight
    expect(bottom).toBe(farmer.headTop - TOUCH_FEEDBACK.overHead)
  })

  it('leaves alone an answer above his head or away from him', () => {
    expect(clearOfFarmer({ x: 190, y: 200 }, farmer)).toEqual({ x: 190, y: 200 })
    expect(clearOfFarmer({ x: 180 + TOUCH_FEEDBACK.nearFarmer, y: 300 }, farmer)).toEqual({
      x: 180 + TOUCH_FEEDBACK.nearFarmer,
      y: 300,
    })
  })
})

describe('clearOfTargets', () => {
  const { halfWidth, halfHeight, gap } = TOUCH_FEEDBACK.label
  const numberAt = (x: number, bottom: number) => ({ left: x - 16, right: x + 16, top: bottom - 38, bottom })

  it('starts an answer over the numbers it would cross as it rises, one after another', () => {
    const lower = numberAt(100, 310)
    const higher = numberAt(110, lower.top - 4)
    const start = { x: 100, y: 300 }
    expect(clearOfTargets(start, [lower])).toEqual({ x: 100, y: lower.top - gap - halfHeight })
    expect(clearOfTargets(start, [higher, lower])).toEqual({ x: 100, y: higher.top - gap - halfHeight })
  })

  it('leaves alone an answer beside the numbers, over them or that stops short of them', () => {
    const number = numberAt(100, 300)
    for (const point of [
      { x: number.right + halfWidth, y: 290 },
      { x: 100, y: number.top - halfHeight },
      { x: 100, y: number.bottom + halfHeight + FLOAT_LABEL.rise },
    ])
      expect(clearOfTargets(point, [number])).toEqual(point)
  })

  it('stays where it was when the numbers leave no room above them', () => {
    const point = { x: 100, y: 40 }
    expect(clearOfTargets(point, [numberAt(100, 45)])).toEqual(point)
  })
})
