import { describe, expect, it } from 'vitest'
import { stepHen, type HenGait } from './henPace'

const GAIT: HenGait = { walkPxPerSecond: 40, catchUpPerSecond: 2, maxHurry: 3, arrivePx: 2 }

describe('stepHen', () => {
  it('walks at her pace when the edge is near', () => {
    expect(stepHen(0, 10, 500, GAIT)).toEqual({ x: 10, walking: true, hurry: 1 })
    expect(stepHen(0, 30, 250, GAIT)).toEqual({ x: 15, walking: true, hurry: 1.5 })
  })

  it('hurries after a far edge, but no faster than her cap', () => {
    const pace = stepHen(0, 400, 100, GAIT)
    expect(pace.hurry).toBe(3)
    expect(pace.x).toBeCloseTo(12)
  })

  it('never walks past the edge', () => {
    expect(stepHen(95, 100, 1000, GAIT).x).toBe(100)
  })

  it('pecks once she is close enough', () => {
    expect(stepHen(99, 100, 16, GAIT)).toEqual({ x: 99, walking: false, hurry: 1 })
  })

  it('never walks back when the edge is behind her', () => {
    expect(stepHen(50, 30, 16, GAIT)).toEqual({ x: 50, walking: false, hurry: 1 })
  })
})
