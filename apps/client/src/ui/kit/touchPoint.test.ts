import { describe, expect, it } from 'vitest'
import { TOUCH_FEEDBACK } from '../../constants/ui'
import { aboveTouch } from './touchPoint'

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
