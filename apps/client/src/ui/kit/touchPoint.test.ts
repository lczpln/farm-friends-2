import { describe, expect, it } from 'vitest'
import { TOUCH_FEEDBACK } from '../../constants/ui'
import { aboveTouch, clearOfFarmer } from './touchPoint'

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

  it('lifts an answer that would sit on the farmer to over his head', () => {
    expect(clearOfFarmer({ x: 190, y: 300 }, farmer)).toEqual({ x: 190, y: 280 - TOUCH_FEEDBACK.overHead })
  })

  it('leaves alone an answer above his head or away from him', () => {
    expect(clearOfFarmer({ x: 190, y: 200 }, farmer)).toEqual({ x: 190, y: 200 })
    expect(clearOfFarmer({ x: 180 + TOUCH_FEEDBACK.nearFarmer, y: 300 }, farmer)).toEqual({
      x: 180 + TOUCH_FEEDBACK.nearFarmer,
      y: 300,
    })
  })
})
